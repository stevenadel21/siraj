/* صوت الأجبية محفوظ على الجهاز.
   الملفات على GitHub Releases (مش على نفس الدومين)، والرد هناك من غير CORS،
   فبنحفظه في الكاش كـopaque — الكاش بيقبله، والـSW بيخدمه cache-first بعد كده.
   بنحفظ ساعتين بس (اللي بتتفتح واللي بعدها) عشان منتفخش جهاز حد:
   الساعة الواحدة حوالي ١١–١٦ ميجا، والسبعة كلهم حوالي ٩٥ ميجا. */
export const AUDIO_CACHE = 'siraj-audio-v1';
export const AUDIO_BASE = 'https://github.com/stevenadel21/siraj/releases/download/agpeya-audio-v1/';
export const AUDIO_ORDER = ['prime', 'terce', 'sext', 'none', 'vespers', 'compline', 'midnight'];
const ORDER_KEY = 'siraj_audio_order';
const MAX_KEPT = 2;   // حد أمان بس لو الجهاز رفض المساحة

/* أحجام الملفات السبعة بالبايت (مقاسة من الريلز نفسه). الردود opaque
   فمش بنقدر نقرا Content-Length بعد الحفظ، والأرقام دي هي اللي بنحسب بيها المساحة. */
export const AUDIO_SIZES = {
  prime: 14906159, terce: 14651001, sext: 13846996, none: 13257257,
  vespers: 10993157, compline: 11267223, midnight: 15663193,
};
export const AUDIO_TOTAL_BYTES = Object.values(AUDIO_SIZES).reduce((a, b) => a + b, 0);

export function audioUrl(hourId) { return AUDIO_BASE + hourId + '.opus'; }

function orderList() {
  try { const a = JSON.parse(localStorage.getItem(ORDER_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function saveOrder(a) { try { localStorage.setItem(ORDER_KEY, JSON.stringify(a)); } catch (e) {} }
function touch(hourId) {
  const a = orderList().filter(x => x !== hourId);
  a.push(hourId);
  saveOrder(a);
}

export async function isKept(hourId) {
  try {
    const c = await caches.open(AUDIO_CACHE);
    return !!(await c.match(audioUrl(hourId), { ignoreVary: true }));
  } catch (e) { return false; }
}

async function trim() {
  const keep = orderList().slice(-MAX_KEPT);
  try {
    const c = await caches.open(AUDIO_CACHE);
    const keys = await c.keys();
    for (const req of keys) {
      const id = (req.url.match(/([a-z]+)\.opus$/) || [])[1];
      if (id && !keep.includes(id)) await c.delete(req);
    }
  } catch (e) {}
}

/* بينزّل الساعة ويحفظها. بيرجع 'kept' لو كانت موجودة، 'stored' لو نزّلها دلوقتي */
export async function keep(hourId) {
  const url = audioUrl(hourId);
  const c = await caches.open(AUDIO_CACHE);
  if (await c.match(url, { ignoreVary: true })) { touch(hourId); return 'kept'; }
  const res = await fetch(url, { mode: 'no-cors', cache: 'no-store' });
  if (!res || (res.type !== 'opaque' && !res.ok)) throw new Error('audio fetch failed');
  await c.put(url, res);
  touch(hourId);
  return 'stored';
}

/* الساعة اللي بعدها في ترتيب الأجبية — بنحمّلها في الخلفية بعد ما الحالية تخلص */
export function nextHour(hourId) {
  const i = AUDIO_ORDER.indexOf(hourId);
  return i < 0 ? null : AUDIO_ORDER[(i + 1) % AUDIO_ORDER.length];
}

/* حالة الصوت على الجهاز: كام ساعة متخزنة وكام ميجا */
export async function audioStatus() {
  const kept = [];
  for (const h of AUDIO_ORDER) { if (await isKept(h)) kept.push(h); }
  const bytes = kept.reduce((n, h) => n + (AUDIO_SIZES[h] || 0), 0);
  return { kept, count: kept.length, total: AUDIO_ORDER.length, bytes, totalBytes: AUDIO_TOTAL_BYTES };
}

export async function clearAudio() {
  try {
    const c = await caches.open(AUDIO_CACHE);
    const ks = await c.keys();
    await Promise.all(ks.map(k => c.delete(k)));
    return true;
  } catch (e) { return false; }
}

/* اتصال محدود أو ضعيف؟ (توفير بيانات، أو ٣G وأقل) — بنستنى اتصال أحسن
   بدل ما ناكل ٩٠ ميجا من بيانات حد */
export function audioMetered() {
  try {
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    if (!c) return false;
    if (c.saveData) return true;
    const t = c.effectiveType;
    if (!t) return false;
    return t !== '4g' && t !== '5g';
  } catch (e) { return false; }
}

let running = false;

/* تنزيل السبعة في الخلفية، ساعة ورا ساعة، من غير ما يزاحم أي شاشة.
   بيكمّل من حيث ما وقف في أي جلسة، وبيسكت لو الاتصال بقى محدود في النص. */
export async function prefetchAudio(onStep) {
  if (running) return { started: false, reason: 'busy' };
  if (audioMetered()) return { started: false, reason: 'metered' };
  running = true;
  try {
    for (const h of AUDIO_ORDER) {
      if (audioMetered()) break;
      if (await isKept(h)) { if (onStep) onStep(await audioStatus()); continue; }
      try { await keep(h); }
      catch (e) {
        // الجهاز رفض المساحة: نرجع للحد الآمن ونقف
        if (String((e && e.name) || '') === 'QuotaExceededError') { await trim(); break; }
      }
      if (onStep) onStep(await audioStatus());
    }
  } finally { running = false; }
  return { started: true };
}

/* بعد ما التطبيق يفتح ويهدى — من غير ما يلمس أول شاشة */
export function kickAudioPrefetch(onStep) {
  const run = () => { prefetchAudio(onStep).catch(() => {}); };
  try {
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 9000 });
    else setTimeout(run, 6000);
  } catch (e) { setTimeout(run, 6000); }
}
