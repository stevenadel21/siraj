/*
  تأملات: مدخل الآباء + تأملات الناس + اللايكات
  الآباء: ملف محلي data/fathers/<BOOK>.json، ولو مش موجود بنقرا من جدول father_reflections
  الناس: view reflections_feed مرتب باللايكات
  اللايك: صف في reflection_likes بمفتاح الجهاز (مفيش حسابات في التطبيق)
*/
const SB = 'https://eszjrjtitrmkbjjkdntg.supabase.co';
const KEY = 'sb_publishable_Fliw91X0sveYlmgnVEzwzg_vUNqh_t9';
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY };

// نفس رقم نسخة باقي الملفات: أي رقم مختلف = نسخة تانية من الوحدة،
// وstore بتاعها فاضي فالتأملات المخفية كانت بترجع تاني
import { store } from './state.js?v=428';

const jsonH = { ...H, 'Content-Type': 'application/json' };
const devH = () => ({ 'x-device-id': deviceId() });

/* مفتاح الجهاز: بيتولد مرة وبيفضل في المتصفح */
export function deviceId() {
  try {
    let id = localStorage.getItem('siraj-device');
    if (!id) {
      id = 'd-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('siraj-device', id);
    }
    return id;
  } catch (e) {
    return 'd-anon';
  }
}

/* ---------- الآباء ---------- */
const fathersCache = new Map();

function pick(v) {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'object') return v.text || v.body || v.quote || null;
  return null;
}

async function fathersLocal(book, ch) {
  let data = fathersCache.get(book);
  if (data === undefined) {
    try {
      const res = await fetch(`data/fathers/${book}.json`, { cache: 'force-cache' });
      data = res && res.ok ? await res.json() : null;
    } catch (e) {
      data = null;
    }
    fathersCache.set(book, data);
  }
  if (!data || typeof data !== 'object') return null;
  const chapters = data.chapters && typeof data.chapters === 'object' ? data.chapters : data;
  const entry = chapters[String(Number(ch))] || chapters[String(ch)] || null;
  const text = pick(entry);
  if (!text) return null;
  const src = entry && typeof entry === 'object' ? entry : {};
  const rawSource = String(src.source || src.title || src.work || src.ref || '').trim();
  // «بتصرف» معناها إن النص ملخّص بكلامنا، مش كلام الأب الحرفي
  const paraphrase = /بتصرف/.test(rawSource);
  return {
    text: String(text).trim(),
    kind: String(src.kind || 'patristic').trim(),
    father: String(src.father || src.author || src.by || '').trim(),
    source: rawSource.replace(/\s*[—–-]?\s*بتصرف\s*$/u, '').trim(),
    sourceRaw: rawSource,
    paraphrase,
  };
}

async function fathersRemote(book, ch) {
  try {
    const url = `${SB}/rest/v1/father_reflections?select=id,book,chapter,body,author,title&book=eq.${encodeURIComponent(book)}&chapter=eq.${Number(ch)}&limit=1`;
    const res = await fetch(url, { headers: { ...H, ...devH() } });
    if (!res.ok) return null;
    const rows = await res.json();
    const r = Array.isArray(rows) ? rows[0] : null;
    if (!r || !r.body) return null;
    return { text: String(r.body).trim(), kind: 'patristic', father: String(r.author || '').trim(), source: String(r.title || '').trim() };
  } catch (e) {
    return null;
  }
}

export async function fathersFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  if (!book) return null;
  const local = await fathersLocal(book, ch);
  if (local) return local;
  return fathersRemote(book, ch);
}

/* ---------- تأملات الناس (الجدول الجديد refl_public) ---------- */
/* القراية من refl_public_feed — view نضيف من غير device_id.
   صفوف الجدول الجديد مالهاش لايكات ولا إبلاغ (دول على الجدول القديم)،
   فبنعلّمها بـnewschema عشان الشاشة ماتعرضش أزرار مش شغالة. */
export async function feedFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  if (!book) return [];
  try {
    const url = `${SB}/rest/v1/refl_public_feed?select=id,book,chapter,body,display_name,created_at,like_count`
      + `&book=eq.${encodeURIComponent(book)}&chapter=eq.${Number(ch)}`
      + '&order=created_at.desc&limit=60';
    const res = await fetch(url, { headers: { ...H, ...devH() } });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    const hidden = (store && Array.isArray(store.data.hiddenRefs)) ? store.data.hiddenRefs : [];
    return rows
      .filter(r => !hidden.includes(r.id))
      .map(r => Object.assign({}, r, { like_count: Number(r.like_count) || 0 }));
  } catch (e) {
    return [];
  }
}

/* اللايكات: صف واحد لكل جهاز لكل تأمل، والعدد من الدالة على السيرفر.
   القراية بتعدي من refl_my_likes اللي بتقارن مفتاح الجهاز، فمفيش device_id بيتعرض. */
export async function myLikes(ids) {
  const list = (ids || []).filter(Boolean).map(String);
  if (!list.length) return new Set();
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/refl_my_likes`, {
      method: 'POST',
      headers: { ...jsonH, ...devH() },
      body: JSON.stringify({ p_ids: list }),
    });
    if (!res.ok) return new Set();
    const rows = await res.json().catch(() => null);
    return new Set(Array.isArray(rows) ? rows.map(String) : []);
  } catch (e) {
    return new Set();
  }
}

export async function setLike(reflectionId, on) {
  const id = String(reflectionId || '');
  if (!id) return false;
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/refl_like`, {
      method: 'POST',
      headers: { ...jsonH, ...devH() },
      body: JSON.stringify({ p_id: id, p_on: !!on }),
    });
    if (!res.ok) return false;
    const n = await res.json().catch(() => -1);
    return Number(n) >= 0;
  } catch (e) {
    return false;
  }
}

function newId() {
  try { return crypto.randomUUID(); } catch (e) {
    const b = crypto.getRandomValues(new Uint8Array(16));
    return uuidFrom(b);
  }
}

/* ---------- النشر العام ---------- */
export async function publishPublic({ book, chapter, body, displayName }) {
  const b = String(book || '').toUpperCase();
  const c = Number(chapter);
  const txt = String(body || '').trim();
  if (!b || !c || !txt) return { ok: false };
  const id = newId();
  const row = {
    id,
    book: b,
    chapter: c,
    body: txt.slice(0, 4000),
    display_name: (displayName && String(displayName).trim().slice(0, 40)) || 'بدون اسم',
    device_id: deviceId(),
  };
  try {
    const res = await fetch(`${SB}/rest/v1/refl_public`, {
      method: 'POST',
      headers: { ...jsonH, ...devH(), Prefer: 'return=minimal' },
      body: JSON.stringify([row]),
    });
    return { ok: res.ok || res.status === 201, id, status: res.status };
  } catch (e) {
    return { ok: false, id: null };
  }
}

/* المسح: دالة على السيرفر بتقارن مفتاح الجهاز بالصف، فمفيش جهاز يمسح صف غيره */
export async function deleteRemoteReflection(id) {
  if (!id) return false;
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/refl_delete_mine`, {
      method: 'POST',
      headers: { ...jsonH, ...devH() },
      body: JSON.stringify({ p_id: String(id) }),
    });
    if (!res.ok) return false;
    const n = await res.json().catch(() => 0);
    return Number(n) > 0;
  } catch (e) {
    return false;
  }
}

/* ---------- المجموعات: الكود هو المفتاح ---------- */
/* مفيش قايمة مجموعات على السيرفر ومفيش كلمة سر في الداتابيز:
   الكود بيتولد على الجهاز، ومنه بيتولّد id المجموعة ومنه بيتولّد مفتاح التشفير.
   اللي معاه الكود بس يقدر يلاقي المجموعة ويقرا نصها. */
function b64url(bytes) {
  let s = '';
  const b = new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function digest(txt) {
  const buf = new TextEncoder().encode(String(txt));
  return new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
}

function uuidFrom(bytes) {
  const h = [...bytes].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/* كود جديد: ١٦ بايت عشوائي، ٢٢ حرف */
export function groupCode() {
  return b64url(crypto.getRandomValues(new Uint8Array(16)));
}

/* بيتقري أسهل في خمستين خمستين، والمسافات بتتشال قبل أي استخدام */
export function groupCodePretty(code) {
  return String(code || '').trim().replace(/\s+/g, '').replace(/(.{5})/g, '$1 ').trim();
}
export function cleanGroupCode(code) {
  return String(code || '').replace(/\s+/g, '');
}

async function groupIdOf(code) {
  const d = await digest('siraj-group-id:' + cleanGroupCode(code));
  return uuidFrom(d.slice(0, 16));
}

async function groupKeyOf(code) {
  const d = await digest('siraj-group-key:' + cleanGroupCode(code));
  return crypto.subtle.importKey('raw', d, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

/* إنشاء مجموعة: الكود بيترجع للمستخدم مرة واحدة، وهو اللي بيبعته للناس */
export async function createGroup(label) {
  const code = groupCode();
  const gid = await groupIdOf(code);
  const salt = b64url(crypto.getRandomValues(new Uint8Array(8)));
  try {
    const res = await fetch(`${SB}/rest/v1/refl_groups`, {
      method: 'POST',
      headers: { ...jsonH, ...devH(), Prefer: 'return=minimal' },
      body: JSON.stringify([{ id: gid, label: String(label || '').trim().slice(0, 60), salt, device_id: deviceId() }]),
    });
    if (!res.ok && res.status !== 201) return { ok: false };
    return { ok: true, code, gid, label: String(label || '').trim().slice(0, 60) };
  } catch (e) {
    return { ok: false };
  }
}

/* فتح كود: لو مفيش مجموعة بالـid ده، الكود غلط */
export async function groupInfo(code) {
  const clean = cleanGroupCode(code);
  if (clean.length < 8) return null;
  const gid = await groupIdOf(clean);
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/refl_group_salt`, {
      method: 'POST',
      headers: { ...jsonH, ...devH() },
      body: JSON.stringify({ gid }),
    });
    if (!res.ok) return null;
    const rows = await res.json().catch(() => null);
    const r = Array.isArray(rows) ? rows[0] : null;
    if (!r) return null;
    return { code: clean, gid, label: String(r.label || '') };
  } catch (e) {
    return null;
  }
}

/* النشر في مجموعة: النص بيتشفّر على الجهاز، والسيرفر بيشوف iv + ciphertext بس */
export async function publishGroup({ code, book, chapter, body, displayName }) {
  const clean = cleanGroupCode(code);
  const b = String(book || '').toUpperCase();
  const c = Number(chapter);
  const txt = String(body || '').trim();
  if (!clean || !b || !c || !txt) return { ok: false };
  try {
    const gid = await groupIdOf(clean);
    const key = await groupKeyOf(clean);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(txt.slice(0, 8000)));
    const res = await fetch(`${SB}/rest/v1/refl_group_posts`, {
      method: 'POST',
      headers: { ...jsonH, ...devH(), Prefer: 'return=minimal' },
      body: JSON.stringify([{
        id: newId(),
        group_id: gid,
        book: b,
        chapter: c,
        iv: b64url(iv),
        ciphertext: b64url(new Uint8Array(ct)),
        display_name: (displayName && String(displayName).trim().slice(0, 40)) || 'بدون اسم',
        device_id: deviceId(),
      }]),
    });
    return { ok: res.ok || res.status === 201, status: res.status };
  } catch (e) {
    return { ok: false };
  }
}

/* قراية تأملات المجموعة: بنجيب الصفوف وبنفك تشفيرها على الجهاز */
export async function groupPosts({ code, book, chapter }) {
  const clean = cleanGroupCode(code);
  if (!clean) return [];
  try {
    const gid = await groupIdOf(clean);
    const key = await groupKeyOf(clean);
    const res = await fetch(`${SB}/rest/v1/rpc/refl_group_posts_for`, {
      method: 'POST',
      headers: { ...jsonH, ...devH() },
      body: JSON.stringify({ gid }),
    });
    if (!res.ok) return [];
    const rows = await res.json().catch(() => null);
    if (!Array.isArray(rows)) return [];
    const b = String(book || '').toUpperCase();
    const out = [];
    for (const r of rows) {
      if (b && String(r.book).toUpperCase() !== b) continue;
      if (chapter && Number(r.chapter) !== Number(chapter)) continue;
      try {
        const iv = Uint8Array.from(atob(String(r.iv).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
        const ct = Uint8Array.from(atob(String(r.ciphertext).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
        out.push(Object.assign({}, r, {
          body: new TextDecoder().decode(pt),
          like_count: 0,
          newschema: true,
          group: true,
        }));
      } catch (e) {
        /* صف مش بيفك بالمفتاح ده: مش من المجموعة دي، بنعديه */
      }
    }
    return out;
  } catch (e) {
    return [];
  }
}

export async function deleteGroupPost(id) {
  if (!id) return false;
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/refl_group_delete_mine`, {
      method: 'POST', headers: { ...jsonH, ...devH() }, body: JSON.stringify({ p_id: String(id) }),
    });
    if (!res.ok) return false;
    return Number(await res.json().catch(() => 0)) > 0;
  } catch (e) {
    return false;
  }
}

export async function deleteGroup(code) {
  const clean = cleanGroupCode(code);
  if (!clean) return false;
  try {
    const gid = await groupIdOf(clean);
    const res = await fetch(`${SB}/rest/v1/rpc/refl_group_drop`, {
      method: 'POST', headers: { ...jsonH, ...devH() }, body: JSON.stringify({ p_gid: gid }),
    });
    if (!res.ok) return false;
    return Number(await res.json().catch(() => 0)) > 0;
  } catch (e) {
    return false;
  }
}

/* ---------- الآباء والصور والصوت (زي ما هي) ---------- */
export function ourAudio(url) {
  const u = String(url || '');
  return u.startsWith(AUDIO_PREFIX) ? u : null;
}

/* إبلاغ عن تأمل: بيتسجل في refl_reports عن طريق دالة، والقراءة مقفولة على الجميع */
export async function reportReflection(id, reason) {
  if (!id || !reason) return false;
  try {
    const res = await fetch(`${SB}/rest/v1/rpc/refl_report`, {
      method: 'POST',
      headers: { ...jsonH, ...devH() },
      body: JSON.stringify({ p_id: String(id), p_reason: String(reason).slice(0, 40) }),
    });
    if (!res.ok) return false;
    const ok = await res.json().catch(() => false);
    return ok === true;
  } catch (e) {
    return false;
  }
}

/* ---------- النشر: التأمل بيتحفظ في الدفتر وبيتنشر في نفس الوقت ---------- */
export async function publishReflection({ book, chapter, body, displayName, audioBlob }) {
  const b = String(book || '').toUpperCase();
  const c = Number(chapter);
  if (!b || !c) return { ok: false };
  let audioUrl = null;
  if (audioBlob) {
    try {
      const ext = (audioBlob.type || '').includes('mp4') ? 'm4a' : 'webm';
      const path = `${deviceId()}/${b}-${c}-${Date.now()}.${ext}`;
      const up = await fetch(`${SB}/storage/v1/object/reflections-audio/${path}`, {
        method: 'POST',
        headers: { ...H, ...devH(), 'Content-Type': audioBlob.type || 'audio/webm', 'x-upsert': 'true' },
        body: audioBlob,
      });
      if (up.ok) {
        const j = await up.json().catch(() => null);
        audioUrl = j && j.Key ? `${SB}/storage/v1/object/public/reflections-audio/${path}` : `${SB}/storage/v1/object/public/reflections-audio/${path}`;
      }
    } catch (e) {
      audioUrl = null;
    }
  }
  try {
    // قاعدة البيانات بترفض تأمل فاضي، والتسجيل الصوتي مالهوش نص،
    // فبنكتب عليه «تسجيل صوتي» عشان الصف ينشر ولحد ما يسمعه يلاقي وصف
    const txt = String(body || '').trim();
    const row = {
      book: b,
      chapter: c,
      body: txt || (audioUrl ? 'تسجيل صوتي' : txt),
      // الجدول بيرفض display_name فاضي (not null)، والتأمل المجهول كان بيترفض
      // بـ400 فما كانش بيتنشر خالص. بنبعت نفس اللي الشاشة بتكتبه للمجهول
      display_name: (displayName && String(displayName).trim()) || 'بدون اسم',
      device_id: deviceId(),
      audio_url: audioUrl,
    };
    const res = await fetch(`${SB}/rest/v1/reflections`, {
      method: 'POST',
      headers: { ...jsonH, ...devH(), Prefer: 'return=representation' },
      body: JSON.stringify([row]),
    });
    let id = null;
    if (res.ok || res.status === 201) {
      const rows = await res.json().catch(() => null);
      if (Array.isArray(rows) && rows[0] && rows[0].id) id = rows[0].id;
    }
    return { ok: res.ok || res.status === 201, audioUrl, status: res.status, id };
  } catch (e) {
    return { ok: false, audioUrl, id: null };
  }
}
