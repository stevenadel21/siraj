/* صوت الأجبية محفوظ على الجهاز.
   الملفات على GitHub Releases (مش على نفس الدومين)، والرد هناك من غير CORS،
   فبنحفظه في الكاش كـopaque — الكاش بيقبله، والـSW بيخدمه cache-first بعد كده.
   بنحفظ ساعتين بس (اللي بتتفتح واللي بعدها) عشان منتفخش جهاز حد:
   الساعة الواحدة حوالي ١١–١٦ ميجا، والسبعة كلهم حوالي ٩٥ ميجا. */
export const AUDIO_CACHE = 'siraj-audio-v1';
export const AUDIO_BASE = 'https://github.com/stevenadel21/siraj/releases/download/agpeya-audio-v1/';
export const AUDIO_ORDER = ['prime', 'terce', 'sext', 'none', 'vespers', 'compline', 'midnight'];
const ORDER_KEY = 'siraj_audio_order';
const MAX_KEPT = 2;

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
  await trim();
  return 'stored';
}

/* الساعة اللي بعدها في ترتيب الأجبية — بنحمّلها في الخلفية بعد ما الحالية تخلص */
export function nextHour(hourId) {
  const i = AUDIO_ORDER.indexOf(hourId);
  return i < 0 ? null : AUDIO_ORDER[(i + 1) % AUDIO_ORDER.length];
}
