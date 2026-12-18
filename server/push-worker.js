/* SIRAJ push worker — Cloudflare Worker + KV.
   مش منشور. بيتفعّل لما صاحب التطبيق يوافق على الاستضافة.
   المسؤوليات:
     POST /subscribe   — التطبيق بيبعت اشتراك الجهاز + التذكيرات الجاهزة
     POST /unsubscribe — بيمسح الاشتراك
     scheduled()       — كل دقيقة: بيبعت أي تذكير وقته جه
   المفاتيح: VAPID_PRIVATE_KEY و VAPID_PUBLIC_KEY و VAPID_SUBJECT من أسرار الـworker،
   مش من الريبو. */

const enc = new TextEncoder();

/* ---------- الحدود ----------
   الـworker بيعمل POSTات من السيرفر لجهاز المستخدم، فممنوع أي حد يحطّ عنوان
   من عنده ويتخلى السيرفر يبعت له. العنوان لازم يكون من خدمات الإشعارات المعروفة. */
const APP_ORIGIN = 'https://stevenadel21.github.io';
const CORS = {
  'access-control-allow-origin': APP_ORIGIN,
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
  'vary': 'origin',
};
const MAX_BODY = 8192;
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /\.push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS },
  });
}

function endpointOk(endpoint) {
  let u;
  try { u = new URL(String(endpoint || '')); } catch (e) { return false; }
  if (u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase();
  return PUSH_HOSTS.some(re => re.test(host));
}

function itemOk(it) {
  if (!it || typeof it !== 'object') return false;
  if (!Number.isFinite(Date.parse(it.at))) return false;
  if (String(it.title || '').length > 120) return false;
  if (String(it.body || '').length > 400) return false;
  if (it.tag && String(it.tag).length > 40) return false;
  // اللينك بيفتح جوه التطبيق: مسموح نسبي أو نفس الأصل بس
  if (it.url && !/^(\.\/|#\/|\/)/.test(String(it.url))) return false;
  return true;
}

const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const b64uDecode = str => {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

function concat(a, b) {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

async function hmac(keyBytes, data) {
  const k = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

/* HKDF-Expand لطول لحد ٣٢ بايت: T(1) = HMAC(prk, info || 0x01) */
async function expand(prk, info, len) {
  const t = await hmac(prk, concat(info, new Uint8Array([1])));
  return t.slice(0, len);
}

/* RFC 8291 — تشفير الحمولة لجهاز واحد (aes128gcm) */
async function encryptPayload(subscription, payloadObj) {
  const uaPublic = b64uDecode(subscription.keys.p256dh);
  const authSecret = b64uDecode(subscription.keys.auth);

  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));

  const authInfo = concat(enc.encode('WebPush: info\0'), concat(uaPublic, asPublic));
  const prk1 = await hmac(authSecret, shared);
  const ikm = await expand(prk1, authInfo, 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = await expand(prk, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await expand(prk, enc.encode('Content-Encoding: nonce\0'), 12);

  const plaintext = enc.encode(JSON.stringify(payloadObj));
  const record = new Uint8Array(plaintext.length + 1);
  record.set(plaintext, 0);
  record[plaintext.length] = 2;

  const cekKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, cekKey, record));

  const rs = new Uint8Array([0, 0, 16, 0]);
  const header = new Uint8Array([...salt, ...rs, asPublic.length, ...asPublic]);
  const body = new Uint8Array(header.length + cipher.length);
  body.set(header, 0);
  body.set(cipher, header.length);
  return body;
}

async function vapidHeaders(endpoint, env) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({
    aud,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.VAPID_SUBJECT || 'mailto:hello@example.com',
  })));
  const unsigned = `${header}.${claims}`;

  const pub = b64uDecode(env.VAPID_PUBLIC_KEY);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: env.VAPID_PRIVATE_KEY };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned)));

  return {
    Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${env.VAPID_PUBLIC_KEY}`,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: '86400',
    Urgency: 'normal',
  };
}

async function sendOne(env, sub, payload) {
  const body = await encryptPayload(sub, payload);
  const headers = await vapidHeaders(sub.endpoint, env);
  const res = await fetch(sub.endpoint, { method: 'POST', headers, body });
  return { ok: res.ok, status: res.status };
}

const key = id => `sub:${id}`;

async function handleSubscribe(request, env) {
  // الحجم الأول، قبل أي تحليل
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_BODY) return json({ error: 'too_large' }, 413);
  let raw = '';
  try { raw = await request.text(); } catch (e) { return json({ error: 'bad body' }, 400); }
  if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413);
  let data;
  try { data = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400); }

  const sub = data && data.sub;
  if (!sub || !endpointOk(sub.endpoint) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    return json({ error: 'bad subscription' }, 400);
  }
  if (String(sub.keys.p256dh).length > 200 || String(sub.keys.auth).length > 100) {
    return json({ error: 'bad subscription' }, 400);
  }
  const id = await sha256(sub.endpoint);
  const items = (Array.isArray(data.items) ? data.items : []).filter(itemOk).slice(0, 40);
  await env.SUBS.put(key(id), JSON.stringify({ sub, items, updatedAt: Date.now() }));
  return json({ ok: true, scheduled: items.length });
}

async function handleUnsubscribe(request, env) {
  const data = await request.text().then(t => JSON.parse(t)).catch(() => ({}));
  if (data && data.endpoint) await env.SUBS.delete(key(await sha256(String(data.endpoint))));
  return json({ ok: true });
}

async function sha256(str) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return b64u(buf);
}

async function runDue(env) {
  const now = Date.now();
  let cursor;
  let sent = 0, failed = 0, dropped = 0;
  do {
    const list = await env.SUBS.list({ cursor });
    cursor = list.cursor;
    for (const k of list.keys) {
      const raw = await env.SUBS.get(k.name);
      if (!raw) continue;
      let rec;
      try { rec = JSON.parse(raw); } catch (e) { await env.SUBS.delete(k.name); continue; }
      const due = (rec.items || []).filter(it => {
        const at = Date.parse(it.at);
        return Number.isFinite(at) && at <= now && now - at <= (it.windowMin || 60) * 60000;
      });
      const stale = (rec.items || []).filter(it => Date.parse(it.at) < now - 24 * 3600 * 1000);
      if (stale.length) rec.items = (rec.items || []).filter(it => !stale.includes(it));
      if (!due.length) {
        if (stale.length) await env.SUBS.put(k.name, JSON.stringify(rec));
        continue;
      }
      for (const item of due) {
        try {
          const r = await sendOne(env, rec.sub, { title: item.title, body: item.body, url: item.url, tag: item.tag });
          if (r.ok) { sent++; rec.items = (rec.items || []).filter(x => x !== item); }
          else if (r.status === 404 || r.status === 410) {
            await env.SUBS.delete(k.name);
            rec.items = [];
            dropped++;
            break;
          } else failed++;
        } catch (e) { failed++; }
      }
      if (rec.items) await env.SUBS.put(k.name, JSON.stringify(rec));
    }
  } while (cursor);
  return { sent, failed, dropped };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // الطلب المسبق من المتصفح: من غيره أي POST من التطبيق بيفشل قبل ما يوصل
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method === 'POST' && url.pathname === '/subscribe') return handleSubscribe(request, env);
    if (request.method === 'POST' && url.pathname === '/unsubscribe') return handleUnsubscribe(request, env);
    if (url.pathname === '/health') {
      return json({ ok: true, configured: Boolean(env.VAPID_PUBLIC_KEY) });
    }
    return json({ error: 'not found' }, 404);
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runDue(env).then(r => console.log('push run', JSON.stringify(r))));
  },
};
