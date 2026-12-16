/* حالة الكتاب على التليفون: أسفار الكتاب بتتحفظ في كاش الـSW،
   والقراية من غير نت محتاجة السفر يكون متخزن قبل كده. */
const TOTAL = 66;

function bookCacheName(keys) {
  return keys.filter(k => /^siraj-v/.test(k)).sort().pop() || null;
}

export async function cacheStatus() {
  try {
    const keys = await caches.keys();
    const k = bookCacheName(keys);
    if (!k) return { cached: 0, total: TOTAL };
    const c = await caches.open(k);
    const reqs = await c.keys();
    const n = reqs.filter(r => /\/data\/bible\/books\/[^/]+\.json$/.test(r.url)).length;
    return { cached: Math.min(n, TOTAL), total: TOTAL };
  } catch (e) {
    return { cached: 0, total: TOTAL };
  }
}

/* الاتصال مش محدود؟ (مفيش توفير بيانات والسرعة 4G أو أحسن)
   ملاحظة: كروم بيقول '4g' على الواي فاي وعلى LTE كمان، فده معناه تنزيل تلقائي
   على بيانات الموبايل لو مش مفعّل توفير البيانات. */
export function unmetered() {
  try {
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    if (!c) return false;
    if (c.saveData) return false;
    const t = c.effectiveType;
    return t === '4g' || t === '5g';
  } catch (e) {
    return false;
  }
}

export function precacheAll() {
  try {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw) return false;
    sw.postMessage({ type: 'siraj-precache-all' });
    return true;
  } catch (e) {
    return false;
  }
}
