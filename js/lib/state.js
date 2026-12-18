import { kvGet, kvGetStrict, kvSet, put, del, all, clearAll, writeHealth } from './db.js?v=428';
import { dayKey, daysAgoKey } from './format.js?v=428';
import { toast } from './ui.js?v=428';
import { loadMeta, bookInfo, booksByTestament, nextBookId } from './bible.js?v=428';

export const FS = [0.86, 0.94, 1, 1.18, 1.4];

export const HOURS = [
  { id: 'prime', name: 'باكر', time: '٦:٠٠ ص', at: 6 },
  { id: 'terce', name: 'الثالثة', time: '٩:٠٠ ص', at: 9 },
  { id: 'sext', name: 'السادسة', time: '١٢:٠٠ م', at: 12 },
  { id: 'none', name: 'التاسعة', time: '٣:٠٠ م', at: 15 },
  { id: 'vespers', name: 'الغروب', time: '٦:٠٠ م', at: 18 },
  { id: 'compline', name: 'النوم', time: '٩:٠٠ م', at: 21 },
  { id: 'midnight', name: 'نصف الليل', time: '١٢:٠٠ ص', at: 0 },
];

export const PLAN_TIMES = [
  { id: 'morning', label: 'الصبح', time: '٦:٠٠ ص', hour: 6 },
  { id: 'noon', label: 'الضهر', time: '١٢:٠٠ م', hour: 12 },
  { id: 'evening', label: 'بالليل', time: '٩:٠٠ م', hour: 21 },
];

export const WEEK_NAMES = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const FONTS = [
  { id: 'naskh', label: 'نسخ', sub: 'الافتراضي', css: "'Noto Naskh Arabic',Amiri,serif" },
  { id: 'amiri', label: 'أميري', sub: 'أهدى في القراية', css: "Amiri,serif" },
  { id: 'scheherazade', label: 'شهرزاد', sub: 'واسع وواضح', css: "'Scheherazade New',Amiri,serif" },
  { id: 'lateef', label: 'لطيف', sub: 'خفيف وسريع', css: "Lateef,Amiri,serif" },
  { id: 'sans', label: 'واضح', sub: 'زي خط التليفون', css: "Cairo,Plex,system-ui,-apple-system,'Segoe UI',sans-serif" },
];

const DEFAULTS = {
  // مفيش اسم افتراضي: اللي يدخل من غير اسم يفضل من غير اسم،
  // ومينفعش اسم المطوّر يتكتب على إنه اسم المستخدم ولا يتنشر في التأملات.
  name: '',
  nameSet: false,
  nameConfirmed: false,
  theme: 'dark',
  fs: 2,
  font: 'naskh',
  tashkeel: true,
  anon: false,
  otBook: 'GEN',
  ntBook: 'MAT',
  pos: { ot: { book: 'GEN', ch: 1 }, nt: { book: 'MAT', ch: 1 } },
  plan: { week: [0, 1, 2, 3, 4, 5, 6], at: 'evening', otOn: true, ntOn: true },
  days: {},
  prayed: {},
  // يوم القداس اللي اختاره (٠ الأحد … ٦ السبت)، وتاريخ آخر اعتراف
  massDay: null,
  lastConfession: null,
  photo: '',
  // عيد الميلاد بصيغة YYYY-MM-DD — اختياري، وبيتكتب جنب الاسم في تقدمي
  birthday: '',
  // اسم الشفيع — اختياري، سطر مع القداس والاعتراف
  saint: '',
  notify: {
    verse: { on: true, at: '07:00' },
    prayer: { on: true, at: '09:00' },
    read: { on: true },
  },
  notifyLog: {},
  hiddenRefs: [],
  // مجموعات التأمل: الكود هو المفتاح، وبيتحفظ على الجهاز بس
  groups: [],
  // الإحصاءات: عدّ الفتحات مجهول (افتراضيًا شغال)، وبعت الاسم (افتراضيًا مقفول)
  statsOpen: true,
  statsName: false,
  read: {},
  completed: {},
  startedAt: new Date().toISOString(),
};

export const store = { data: structuredClone(DEFAULTS), saves: [], reflections: [], ready: false, readFailed: false };

let saveTimer = null;
let quotaTold = false;

function writeApp() {
  return kvSet('app', store.data).then(ok => {
    if (!ok) {
      const h = writeHealth();
      if (h.quota && !quotaTold) {
        quotaTold = true;
        try { toast('المساحة على الجهاز خلصت — اتحفظ مؤقتًا بس.'); } catch (e) {}
      }
    }
    return ok;
  }).catch(() => false);
}

export function persist() {
  // ممنوع نحفظ قبل ما الحالة المحفوظة تتحمّل — أي حفظ بدري بيكتب الافتراضيات
  // فوق اللي متخزّن، وده اللي كان بيرجّع شاشة الاسم وبيضيّع التقدم مع كل فتحة
  if (!store.ready || store.readFailed) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const ok = await writeApp();
    // محاولة تانية بعد ٣ ثواني: التخزين بيرفض أحيانًا وهو مشغول ويرضى بعد لحظة
    if (!ok && !store.readFailed) setTimeout(() => { writeApp(); }, 3000);
  }, 60);
}

/* حفظ فوري — بيتنادى لما الصفحة تتقفل أو تتخفي، عشان اللي كتبه ما يضيعش */
export function flushNow() {
  if (!store.ready || store.readFailed) return Promise.resolve(false);
  clearTimeout(saveTimer);
  saveTimer = null;
  return writeApp();
}

export async function initStore() {
  // سقف زمني على التحميل كله: لو التخزين علّق، بنكمل بالافتراضيات والتطبيق بيفتح
  await Promise.race([loadMeta().catch(() => {}), new Promise(r => setTimeout(r, 3000))]);
  // قراءة صارمة: مهلة قصيرة أو خطأ مش معناه «مفيش بيانات».
  // بنحاول تاني بمهلة أطول، ولو فشلنا برضه بنقفل الكتابة خالص بدل ما نكتب
  // الافتراضيات فوق تقدمه.
  let read = await kvGetStrict('app');
  for (let i = 0; i < 3 && !read.ok; i++) {
    await new Promise(r => setTimeout(r, 350 * (i + 1)));
    read = await kvGetStrict('app', 8000);
  }
  if (!read.ok) {
    store.readFailed = true;
    store.ready = false;
    return false;
  }
  const saved = read.value;
  if (saved && typeof saved === 'object') {
    store.data = Object.assign(structuredClone(DEFAULTS), saved);
    store.data.pos = Object.assign(structuredClone(DEFAULTS.pos), saved.pos || {});
    store.data.plan = Object.assign(structuredClone(DEFAULTS.plan), saved.plan || {});
    // الإشعارات كانت بتتبني بمزج سطحي: أي مفتاح جديد يضيع من محفوظ قديم.
    // بنمزج كل فرع لوحده عشان الافتراضيات تفضل موجودة.
    store.data.notify = Object.assign(structuredClone(DEFAULTS.notify), saved.notify || {});
    for (const k of ['verse', 'prayer', 'read']) {
      store.data.notify[k] = Object.assign({}, DEFAULTS.notify[k], (saved.notify && saved.notify[k]) || {});
    }
    if (!Array.isArray(store.data.plan.week)) store.data.plan.week = [0, 1, 2, 3, 4, 5, 6];
    // هجرة مرة واحدة: الإعدادات كانت بتحفظ الاسم من غير ما تعلّم إنه هو اللي كتبه،
    // فأي اسم متسجل ومش الافتراضي يبقى هو كتبه فعلاً.
    if (!store.data.nameSet && store.data.name && store.data.name !== DEFAULTS.name) {
      store.data.nameSet = true;
    }
    // هجرة مرة واحدة: الخط الافتراضي القديم (واضح) بيتحوّل للنسخ،
    // وبعد كده اختياره هو اللي بيمشي.
    if (!store.data.fontMoved && store.data.font !== 'naskh') {
      store.data.font = 'naskh';
      store.data.fontMoved = true;
    }
  }
  const sorted = (list) => (Array.isArray(list) ? list : []).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  store.saves = sorted(await all('saves').catch(() => []));
  store.reflections = sorted(await all('reflections').catch(() => []));
  store.ready = true;
  store.readFailed = false;
  try { applyPrefs(); } catch (e) {}
  return true;
}

/* اسم المطوّر اللي اتكتب غلط على إنه اسم المستخدم: بنسأله مرة واحدة بس */
export function needsNameConfirm() {
  return store.data.name === 'ستيفن' && !store.data.nameConfirmed;
}
export function confirmName(choice) {
  // choice: 'yes' | 'change' | 'none'
  if (choice === 'none') store.data.name = '';
  store.data.nameConfirmed = true;
  if (choice === 'yes') store.data.nameSet = true;
  persist();
}

export function applyPrefs() {
  const d = store.data;
  const root = document.documentElement;
  root.dataset.theme = d.theme === 'light' ? 'light' : 'dark';
  root.dataset.font = FONTS.some(f => f.id === d.font) ? d.font : 'naskh';
  root.style.setProperty('--fs', String(FS[d.fs] ?? 1));
  const meta = document.querySelector('meta[name="theme-color"]');
  // نفس اللون اللي في index.html والمانيفست — الشريط مايتغيّرش بعد التحميل
  if (meta) meta.setAttribute('content', d.theme === 'light' ? '#F6F2E9' : '#0B0908');
  // جوه تطبيق أندرويد: بنقول للقشرة الثيم عشان ألوان شريط الحالة والأيقونات
  try {
    const N = window.SirajNative;
    if (N && typeof N.setTheme === 'function') N.setTheme(root.dataset.theme);
  } catch (e) {}
}

/* ---------- الخطة ---------- */
export function testamentOf(bookId) {
  const b = bookInfo(bookId);
  return b ? b.testament : 1;
}
export function planFor(t) {
  const p = store.data.pos[t];
  const b = bookInfo(p.book);
  return { book: p.book, ch: p.ch, info: b, testament: t };
}
export function planTime() {
  return PLAN_TIMES.find(x => x.id === store.data.plan.at) || PLAN_TIMES[2];
}
export function planWeek() {
  const w = store.data.plan.week;
  return Array.isArray(w) ? w.slice().sort() : [0, 1, 2, 3, 4, 5, 6];
}
export function isPlanDay(d = new Date()) {
  return planWeek().includes(d.getDay());
}
export function enabledTestaments() {
  const p = store.data.plan;
  const out = [];
  if (p.otOn !== false) out.push('ot');
  if (p.ntOn !== false) out.push('nt');
  return out.length ? out : ['ot', 'nt'];
}
export function setTestamentOn(t, on) {
  const p = store.data.plan;
  if (!on && enabledTestaments().length === 1 && enabledTestaments()[0] === t) return false;
  if (t === 'ot') p.otOn = !!on; else p.ntOn = !!on;
  persist();
  return true;
}
export function toggleWeekDay(dow) {
  const p = store.data.plan;
  const set = new Set(planWeek());
  if (set.has(dow)) { if (set.size === 1) return false; set.delete(dow); }
  else set.add(dow);
  p.week = [...set].sort();
  persist();
  return true;
}
export function setAllWeek() {
  store.data.plan.week = [0, 1, 2, 3, 4, 5, 6];
  persist();
}
export function setPlanTime(id) {
  if (!PLAN_TIMES.some(x => x.id === id)) return;
  store.data.plan.at = id;
  persist();
}
export function setPlanPos(t, bookId, ch) {
  const b = bookInfo(bookId);
  if (!b) return;
  const c = Math.min(Math.max(1, Number(ch) || 1), b.chapters);
  store.data.pos[t] = { book: bookId, ch: c };
  if (t === 'nt') store.data.ntBook = bookId; else store.data.otBook = bookId;
  // لو غيّر خطته النهاردة، ورد النهاردة يمشي ورا الخطة الجديدة —
  // إلا لو الإصحاح ده اتقرا خلاص، فمش بنلمس اللي اتعمل
  const day = store.data.days[dayKey()];
  if (day && day.portion) day.portion[t] = { book: bookId, ch: c };
  persist();
}

// يوم قراية = أي يوم اتقرا فيه إصحاح، مشروط بالخطة الحالية —
// كده تغيير الخطة مش بيغيّر تاريخه
function dayHasReading(d) {
  return !!(d && (d.ot || d.nt));
}
export function dayNumber() {
  const full = Object.values(store.data.days).filter(dayHasReading).length;
  return full + 1;
}
export function isRead(book, ch) {
  return Boolean(store.data.read[`${book}.${ch}`]);
}
export function markRead(book, ch, opts = {}) {
  const key = `${book}.${ch}`;
  const fresh = !store.data.read[key];
  // تاريخ أول قراية بس هو اللي بيتسجل — إعادة التعليم مابتغيّرش التاريخ الأصلي
  store.data.read[key] = store.data.read[key] || new Date().toISOString();
  const t = testamentOf(book) === 2 ? 'nt' : 'ot';
  // backfill = بيتحفظ في التقدم بس مش بيتحسب على قراية النهاردة
  if (!opts.backfill) {
    const dk = dayKey();
    const d = store.data.days[dk] = Object.assign({ ot: false, nt: false }, store.data.days[dk] || {});
    d[t] = true;
    if (!Array.isArray(d.list)) d.list = [];
    if (!d.list.includes(key)) d.list.push(key);
  }
  persist();
  try { window.dispatchEvent(new Event('siraj:read')); } catch (e) {}
  return { fresh, testament: t };
}

export function markChapters(book, list, opts = {}) {
  const added = [];
  for (const c of list) if (!isRead(book, c)) { markRead(book, c, opts); added.push(c); }
  return added;
}

export function unmarkChapters(book, list) {
  const removed = [];
  for (const c of list) {
    const key = `${book}.${c}`;
    if (store.data.read[key]) { delete store.data.read[key]; removed.push(c); }
  }
  if (removed.length) persist();
  return removed;
}

export function chapterNumbers(bookId) {
  const b = bookInfo(bookId);
  return b ? Array.from({ length: b.chapters }, (_, i) => i + 1) : [];
}

export function bookReadCount(bookId) {
  const b = bookInfo(bookId);
  if (!b) return 0;
  let n = 0;
  for (let c = 1; c <= b.chapters; c++) if (isRead(bookId, c)) n++;
  return n;
}

/* بيعلّم السفر كله مقروء من غير ما يتحسب على النهاردة، وبيرجّع اللي اتضاف علشان التراجع */
export function markWholeBook(bookId) {
  const b = bookInfo(bookId);
  if (!b) return { added: [], total: 0 };
  const added = markChapters(bookId, chapterNumbers(bookId), { backfill: true });
  advancePlanPastRead(b.testament === 2 ? 'nt' : 'ot');
  return { added, total: b.chapters };
}

export function clearWholeBook(bookId) {
  if (!bookInfo(bookId)) return { removed: [] };
  return { removed: unmarkChapters(bookId, chapterNumbers(bookId)) };
}

/* لو مكان الخطة بقى ورا إصحاحات متعلّمة، قدّمه لأول إصحاح لسه مقروءش */
export function advancePlanPastRead(t) {
  const p = store.data.pos[t];
  if (!p) return false;
  let changed = false;
  for (let guard = 0; guard < 2000; guard++) {
    const b = bookInfo(p.book);
    if (!b) break;
    if (!isRead(p.book, p.ch)) break;
    if (p.ch < b.chapters) { p.ch += 1; changed = true; continue; }
    const nb = nextBookId(p.book, t);
    if (!nb) break;
    p.book = nb; p.ch = 1; changed = true;
  }
  if (changed) persist();
  return changed;
}
export function unmarkRead(book, ch) {
  const key = `${book}.${ch}`;
  if (!store.data.read[key]) return { wasRead: false };
  delete store.data.read[key];
  const t = testamentOf(book) === 2 ? 'nt' : 'ot';
  const d = store.data.days[dayKey()];
  if (d) {
    if (Array.isArray(d.list)) d.list = d.list.filter(k => k !== key);
    const still = (d.list || []).some(k => testamentOf(k.split('.')[0]) === (t === 'nt' ? 2 : 1));
    if (!still) d[t] = false;
  }
  const p = store.data.pos[t];
  if (p && p.book === book && p.ch === ch + 1) p.ch = ch;
  persist();
  return { wasRead: true, testament: t };
}
// الرجوع عن «تم»: بيرجّع مؤشر الخطة على الإصحاح اللي اتشال، لو كان عدّاه
export function restorePlanPos(t, book, ch) {
  const p = store.data.pos[t];
  if (!p) return false;
  const order = booksByTestament(t === 'nt' ? 2 : 1).map(b => b.id);
  const want = order.indexOf(book);
  const have = order.indexOf(p.book);
  if (want < 0) return false;
  if (have > want || (have === want && p.ch > ch)) {
    p.book = book; p.ch = ch; persist(); return true;
  }
  return false;
}

export function advancePlan(t) {
  const p = store.data.pos[t];
  const b = bookInfo(p.book);
  if (!b) return null;
  if (p.ch < b.chapters) { p.ch += 1; persist(); return { book: p.book, ch: p.ch }; }
  const nb = nextBookId(p.book, t);
  // السفر اللي خلص بيتاخد قبل ما المؤشر يتحرك — كان بيرجع السفر الجديد
  // فالرسالة كانت بتقول «خلصت X — كمّلنا بـX»
  const finished = p.book;
  store.data.completed[finished] = new Date().toISOString();
  if (nb) { p.book = nb; p.ch = 1; persist(); return { book: nb, ch: 1, finishedBook: finished }; }
  persist();
  return { finishedBook: finished, finishedTestament: true };
}
export function setPlanBook(t, bookId) {
  setPlanPos(t, bookId, 1);
}
export function todayDone() {
  const d = store.data.days[dayKey()] || {};
  const en = enabledTestaments();
  const flags = { ot: !!d.ot, nt: !!d.nt };
  const doneCount = en.filter(t => flags[t]).length;
  return { ot: flags.ot, nt: flags.nt, done: doneCount, total: en.length, both: doneCount === en.length };
}

export function streak() {
  let n = 0;
  const started = dayHasReading(store.data.days[dayKey()]);
  for (let i = started ? 0 : 1; i < 400; i++) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    if (!isPlanDay(dt)) continue;
    if (dayHasReading(store.data.days[daysAgoKey(i)])) n++;
    else if (i > 0) break;
  }
  return n;
}

export function chaptersRead() {
  let ot = 0, nt = 0;
  for (const key of Object.keys(store.data.read)) {
    const book = key.split('.')[0];
    if (testamentOf(book) === 2) nt++; else ot++;
  }
  return { ot, nt, total: ot + nt };
}

export function bookProgress(bookId) {
  const b = bookInfo(bookId);
  if (!b) return 0;
  let n = 0;
  for (let c = 1; c <= b.chapters; c++) if (isRead(bookId, c)) n++;
  return n / b.chapters;
}

/* الباقي من مكانك لآخر العهد */
export function remainingChapters() {
  const out = { ot: 0, nt: 0 };
  for (const t of ['ot', 'nt']) {
    const list = booksByTestament(t === 'nt' ? 2 : 1);
    const p = store.data.pos[t];
    let idx = list.findIndex(b => b.id === p.book);
    if (idx < 0) idx = 0;
    for (let i = idx; i < list.length; i++) {
      const b = list[i];
      const from = i === idx ? p.ch : 1;
      for (let c = from; c <= b.chapters; c++) if (!isRead(b.id, c)) out[t]++;
    }
  }
  return out;
}

/* تقدير الخلاص على الخطة الحالية */
export function planEstimate() {
  const rem = remainingChapters();
  const en = enabledTestaments();
  const total = en.reduce((n, t) => n + rem[t], 0);
  const perDay = Math.max(1, en.length);
  const week = planWeek().length || 7;
  const readingDays = Math.ceil(total / perDay);
  const calendarDays = Math.ceil(readingDays * 7 / week);
  const finish = new Date();
  finish.setDate(finish.getDate() + calendarDays);
  return { total, readingDays, calendarDays, finish };
}

/* ---------- الأجبية ---------- */
// صلاة الساعة اللي إحنا فيها دلوقتي (٩ بالليل = صلاة النوم)
export function currentHour(now = new Date()) {
  const h = now.getHours() + now.getMinutes() / 60;
  const order = HOURS.filter(x => x.at !== 0).sort((a, b) => a.at - b.at);
  let cur = HOURS.find(x => x.id === 'midnight');
  for (const x of order) if (h >= x.at) cur = x;
  return cur;
}
export function nextHour(now = new Date()) {
  const h = now.getHours() + now.getMinutes() / 60;
  const order = HOURS.filter(x => x.at !== 0).sort((a, b) => a.at - b.at);
  for (const x of order) if (x.at > h) return x;
  return HOURS.find(x => x.id === 'midnight');
}
export function prayedToday() {
  return store.data.prayed[dayKey()] || [];
}
export function markPrayed(hourId) {
  const dk = dayKey();
  const list = store.data.prayed[dk] || [];
  if (!list.includes(hourId)) list.push(hourId);
  store.data.prayed[dk] = list;
  persist();
  return list;
}
export function prayedPct() { return prayedToday().length / HOURS.length; }

/* ---------- الدفتر ---------- */
export async function saveVerse(entry) {
  const item = Object.assign({ at: new Date().toISOString() }, entry);
  await put('saves', item);
  store.saves = store.saves.filter(s => s.id !== item.id).concat(item)
    .sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  return item;
}
export async function removeSave(id) {
  await del('saves', id);
  store.saves = store.saves.filter(s => s.id !== id);
}
export function findSave(id) { return store.saves.find(s => s.id === id) || null; }

export async function saveReflection(entry) {
  const item = Object.assign({ id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString() }, entry);
  await put('reflections', item);
  store.reflections = [item].concat(store.reflections);
  return item;
}
/* التأمل اللي بيتشال: بنرجع الصف نفسه عشان اللي بينادي يعرف يمسح نسخته المنشورة */
export async function removeReflection(id) {
  const rec = store.reflections.find(r => r.id === id) || null;
  await del('reflections', id);
  store.reflections = store.reflections.filter(r => r.id !== id);
  return rec;
}

/* نسخة السيرفر: السيرفر بيرفض المسح، فبنخفيه من كل عرض في التطبيق */
export function hideRemoteReflection(remoteId) {
  if (!remoteId) return;
  if (!Array.isArray(store.data.hiddenRefs)) store.data.hiddenRefs = [];
  if (!store.data.hiddenRefs.includes(remoteId)) {
    store.data.hiddenRefs.push(remoteId);
    persist();
  }
}

/* بعد النشر: بنربط صف الدفتر بصف السيرفر عشان المسح يلاقيه */
export async function setReflectionRemote(id, remoteId, audioUrl) {
  const r = store.reflections.find(x => x.id === id);
  if (!r) return null;
  if (remoteId) r.remoteId = remoteId;
  if (audioUrl) r.audioUrl = audioUrl;
  await put('reflections', r);
  return r;
}

export async function resetAll() {
  await clearAll();
  store.data = structuredClone(DEFAULTS);
  store.saves = [];
  store.reflections = [];
  persist();
  applyPrefs();
}
