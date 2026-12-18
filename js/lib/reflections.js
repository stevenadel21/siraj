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
import { store } from './state.js?v=424';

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

/* ---------- تأملات الناس ---------- */
export async function feedFor(bookId, ch) {
  const book = String(bookId || '').toUpperCase();
  try {
    const url = `${SB}/rest/v1/reflections_feed?select=id,book,chapter,body,display_name,created_at,like_count,audio_url`
      + `&book=eq.${encodeURIComponent(book)}&chapter=eq.${Number(ch)}`
      + '&order=like_count.desc,created_at.desc&limit=60';
    const res = await fetch(url, { headers: { ...H, ...devH() } });
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    const hidden = (store && Array.isArray(store.data.hiddenRefs)) ? store.data.hiddenRefs : [];
    return hidden.length ? rows.filter(r => !hidden.includes(r.id)) : rows;
  } catch (e) {
    return [];
  }
}

/* مسح الصف المنشور: لو السيرفر رفض، بنخفيه عندنا (الصف بيفضل على السيرفر) */
export async function deleteRemoteReflection(id) {
  if (!id) return false;
  try {
    const res = await fetch(`${SB}/rest/v1/reflections?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE', headers: { ...H, ...devH(), Prefer: 'return=representation' },
    });
    if (!res.ok) return false;
    const rows = await res.json().catch(() => null);
    return Array.isArray(rows) && rows.length === 0 ? false : true;
  } catch (e) {
    return false;
  }
}

/* اللايكات بتاعت الجهاز ده */
export async function myLikes(ids) {
  const list = (ids || []).filter(Boolean);
  if (!list.length) return new Set();
  try {
    const url = `${SB}/rest/v1/reflection_likes?select=reflection_id&device_id=eq.${encodeURIComponent(deviceId())}&reflection_id=in.(${list.map(x => `"${String(x).replace(/"/g, '')}"`).join(',')})`;
    const res = await fetch(url, { headers: { ...H, ...devH() } });
    if (!res.ok) return new Set();
    const rows = await res.json();
    return new Set((rows || []).map(r => r.reflection_id));
  } catch (e) {
    return new Set();
  }
}

/* اللايك بيتأكد بعد الكتابة: السيرفر بيرجع 200 من غير ما يحفظ، فبنقرا الصف تاني */
async function likedNow(id) {
  try {
    const url = `${SB}/rest/v1/reflection_likes?select=reflection_id&reflection_id=eq.${encodeURIComponent(id)}&device_id=eq.${encodeURIComponent(deviceId())}&limit=1`;
    const res = await fetch(url, { headers: { ...H, ...devH() } });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows.length > 0 : null;
  } catch (e) {
    return null;
  }
}

export async function setLike(reflectionId, on) {
  const id = String(reflectionId || '');
  if (!id) return false;
  try {
    if (on) {
      const res = await fetch(`${SB}/rest/v1/reflection_likes`, {
        method: 'POST',
        headers: { ...jsonH, ...devH(), Prefer: 'return=minimal' },
        body: JSON.stringify([{ reflection_id: id, device_id: deviceId() }]),
      });
      if (!res.ok && res.status !== 409) return false;
      const now = await likedNow(id);
      return now === null ? true : now;   // لو القراءة مش مسموحة بنسيب التفاؤل
    }
    const url = `${SB}/rest/v1/reflection_likes?reflection_id=eq.${encodeURIComponent(id)}&device_id=eq.${encodeURIComponent(deviceId())}`;
    const res = await fetch(url, { method: 'DELETE', headers: { ...H, ...devH(), Prefer: 'return=minimal' } });
    if (!res.ok) return false;
    const now = await likedNow(id);
    return now === null ? true : !now;
  } catch (e) {
    return false;
  }
}

/* ---------- الأمان: صوتنا إحنا بس، والإبلاغ عن تأمل ---------- */
// رابط الصوت لازم يكون من مخزن المشروع نفسه. أي رابط بره بيتعامل معاملة تأمل مكتوب،
// عشان صف واحد في الجدول ما يخلّيش كل الأجهزة تنزّل من عنوان حد تاني.
const AUDIO_PREFIX = `${SB}/storage/v1/object/public/reflections-audio/`;

export function ourAudio(url) {
  const u = String(url || '');
  return u.startsWith(AUDIO_PREFIX) ? u : null;
}

/* إبلاغ عن تأمل: بيتسجل في reflection_reports، والقراءة مقفولة على الجميع */
export async function reportReflection(id, reason) {
  if (!id || !reason) return false;
  try {
    const res = await fetch(`${SB}/rest/v1/reflection_reports`, {
      method: 'POST',
      headers: { ...jsonH, ...devH(), Prefer: 'return=minimal' },
      body: JSON.stringify([{ reflection_id: String(id), reason: String(reason).slice(0, 40), device_id: deviceId() }]),
    });
    return res.ok || res.status === 201;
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
