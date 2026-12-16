let pool = null;
const TODAY_KEY = 'siraj.verse.today';

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// طلب واحد بس للمجموع: أكتر من شاشة بتطلبه في نفس اللحظة (الرئيسية والإشعارات)،
// وكان بينزل مرتين على نت ضعيف وبيزاحم الإصحاح اللي المستخدم مستنيه
let poolPromise = null;
// بنستنى الجهاز يبقى فاضي (أو ٦ ثواني على الأكثر) قبل ما نطلب المجموع،
// علشان الإصحاح اللي المستخدم داس عليه يبقى له الأولوية في النت
function idle() {
  return new Promise((res) => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => res(), { timeout: 6000 });
    else setTimeout(res, 3000);
  });
}
export function versePool() {
  if (pool) return Promise.resolve(pool);
  if (!poolPromise) {
    poolPromise = idle().then(() => fetch('data/verses.json', { cache: 'force-cache' }))
      .then(r => r.json())
      .then((j) => { pool = j; return j; })
      .catch((e) => { poolPromise = null; throw e; });
  }
  return poolPromise;
}

export function dayOfYear(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d - start) / 86400000);
}

/* آية اليوم محفوظة زي ما هي، فأي مسار محتاجها (الإشعار مثلًا) مابيستناش
   تحميل المجموع كله ولا بيفكّه من جديد */
export function storedVerse(d = new Date()) {
  try {
    const r = JSON.parse(localStorage.getItem(TODAY_KEY) || 'null');
    if (r && r.day === dayKey(d) && r.v && r.v.t) return r.v;
  } catch (e) {}
  return null;
}

export async function verseOfDay(d = new Date()) {
  const known = storedVerse(d);
  if (known) return known;
  const list = await versePool();
  const v = list[dayOfYear(d) % list.length];
  try { localStorage.setItem(TODAY_KEY, JSON.stringify({ day: dayKey(d), v })); } catch (e) {}
  return v;
}
