import { kvGet, kvSet, put, del, all, clearAll } from './db.js';
import { dayKey, daysAgoKey } from './format.js';
import { loadMeta, bookInfo, nextBookId } from './bible.js';

export const FS = [0.86, 0.94, 1, 1.1, 1.22];

export const HOURS = [
  { id: 'prime', name: 'باكر', time: '٦:٠٠ ص', at: 6 },
  { id: 'terce', name: 'الثالثة', time: '٩:٠٠ ص', at: 9 },
  { id: 'sext', name: 'السادسة', time: '١٢:٠٠ م', at: 12 },
  { id: 'none', name: 'التاسعة', time: '٣:٠٠ م', at: 15 },
  { id: 'vespers', name: 'الغروب', time: '٦:٠٠ م', at: 18 },
  { id: 'compline', name: 'النوم', time: '٩:٠٠ م', at: 21 },
  { id: 'midnight', name: 'نصف الليل', time: '١٢:٠٠ ص', at: 0 },
];

const DEFAULTS = {
  name: 'ستيفن',
  theme: 'dark',
  fs: 2,
  tashkeel: true,
  anon: false,
  otBook: 'GEN',
  ntBook: 'MAT',
  pos: { ot: { book: 'GEN', ch: 1 }, nt: { book: 'MAT', ch: 1 } },
  days: {},
  prayed: {},
  read: {},
  completed: {},
  startedAt: new Date().toISOString(),
};

export const store = { data: structuredClone(DEFAULTS), saves: [], reflections: [], ready: false };

let saveTimer = null;
export function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { kvSet('app', store.data); }, 60);
}

export async function initStore() {
  await loadMeta();
  const saved = await kvGet('app');
  if (saved && typeof saved === 'object') {
    store.data = Object.assign(structuredClone(DEFAULTS), saved);
    store.data.pos = Object.assign(structuredClone(DEFAULTS.pos), saved.pos || {});
  }
  store.saves = (await all('saves')).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  store.reflections = (await all('reflections')).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  store.ready = true;
  applyPrefs();
}

export function applyPrefs() {
  const d = store.data;
  document.documentElement.dataset.theme = d.theme === 'light' ? 'light' : 'dark';
  document.documentElement.style.setProperty('--fs', String(FS[d.fs] ?? 1));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', d.theme === 'light' ? '#F6F2E9' : '#070A12');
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
export function dayNumber() {
  const full = Object.values(store.data.days).filter(d => d && d.ot && d.nt).length;
  return full + 1;
}
export function isRead(book, ch) {
  return Boolean(store.data.read[`${book}.${ch}`]);
}
export function markRead(book, ch) {
  const key = `${book}.${ch}`;
  const fresh = !store.data.read[key];
  store.data.read[key] = new Date().toISOString();
  const t = testamentOf(book) === 2 ? 'nt' : 'ot';
  const dk = dayKey();
  store.data.days[dk] = Object.assign({ ot: false, nt: false }, store.data.days[dk] || {});
  store.data.days[dk][t] = true;
  persist();
  return { fresh, testament: t };
}
export function advancePlan(t) {
  const p = store.data.pos[t];
  const b = bookInfo(p.book);
  if (!b) return null;
  if (p.ch < b.chapters) { p.ch += 1; persist(); return { book: p.book, ch: p.ch }; }
  const nb = nextBookId(p.book, t);
  store.data.completed[p.book] = new Date().toISOString();
  if (nb) { p.book = nb; p.ch = 1; persist(); return { book: nb, ch: 1, finishedBook: p.book }; }
  persist();
  return { finishedBook: p.book, finishedTestament: true };
}
export function setPlanBook(t, bookId) {
  store.data.pos[t] = { book: bookId, ch: 1 };
  if (t === 2) store.data.ntBook = bookId; else store.data.otBook = bookId;
  persist();
}
export function todayDone() {
  const d = store.data.days[dayKey()] || {};
  return { ot: !!d.ot, nt: !!d.nt, both: !!(d.ot && d.nt) };
}

export function streak() {
  let n = 0;
  const today = store.data.days[dayKey()];
  let i = today && (today.ot || today.nt) ? 0 : 1;
  for (; i < 400; i++) {
    const d = store.data.days[daysAgoKey(i)];
    if (d && (d.ot || d.nt)) n++;
    else break;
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

/* ---------- الأجبية ---------- */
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
export async function removeReflection(id) {
  await del('reflections', id);
  store.reflections = store.reflections.filter(r => r.id !== id);
}

export async function resetAll() {
  await clearAll();
  store.data = structuredClone(DEFAULTS);
  store.saves = [];
  store.reflections = [];
  persist();
  applyPrefs();
}
