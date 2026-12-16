/* تخزين محلي — IndexedDB مع بديل في الذاكرة لو المتصفح رافض */
const DB_NAME = 'siraj';
const DB_VER = 1;
const STORES = ['kv', 'reflections', 'saves'];
let dbPromise = null;
const memory = { kv: new Map(), reflections: new Map(), saves: new Map() };
let useMemory = false;
// أي عملية تخزين ليها سقف زمني: لو التخزين اتقفل أو علّق، التطبيق بيفتح عادي
// وبيشتغل من الذاكرة بدل ما يقف على شاشة فاضية.
const OPEN_MS = 2500;
const OP_MS = 2000;

function withTimeout(p, ms, fb) {
  return Promise.race([
    p.catch(() => fb),
    new Promise(r => setTimeout(() => r(fb), ms)),
  ]);
}

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = withTimeout(new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VER); }
    catch (e) { useMemory = true; return resolve(null); }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('reflections')) db.createObjectStore('reflections', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { useMemory = true; resolve(null); };
    req.onblocked = () => { useMemory = true; resolve(null); };
  }), OPEN_MS, null).then(db => {
    if (!db) useMemory = true;
    return db;
  });
  return dbPromise;
}

function tx(db, store, mode) { return db.transaction(store, mode).objectStore(store); }

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function kvGet(key, fallback = null) {
  const db = await open();
  if (!db || useMemory) return memory.kv.has(key) ? memory.kv.get(key) : fallback;
  try {
    const v = await withTimeout(wrap(tx(db, 'kv', 'readonly').get(key)), OP_MS, undefined);
    return v === undefined ? fallback : v;
  } catch (e) { return fallback; }
}

export async function kvSet(key, value) {
  const db = await open();
  if (!db || useMemory) { memory.kv.set(key, value); return; }
  try { await withTimeout(wrap(tx(db, 'kv', 'readwrite').put(value, key)), OP_MS, null); }
  catch (e) { memory.kv.set(key, value); }
}

export async function put(store, value) {
  const db = await open();
  if (!db || useMemory) { memory[store].set(value.id, value); return; }
  try { await withTimeout(wrap(tx(db, store, 'readwrite').put(value)), OP_MS, null); }
  catch (e) { memory[store].set(value.id, value); }
}

export async function all(store) {
  const db = await open();
  if (!db || useMemory) return [...memory[store].values()];
  try { return (await withTimeout(wrap(tx(db, store, 'readonly').getAll()), OP_MS, null)) || [...memory[store].values()]; }
  catch (e) { return [...memory[store].values()]; }
}

export async function del(store, id) {
  const db = await open();
  if (!db || useMemory) { memory[store].delete(id); return; }
  try { await withTimeout(wrap(tx(db, store, 'readwrite').delete(id)), OP_MS, null); }
  catch (e) { memory[store].delete(id); }
}

export async function clear(store) {
  const db = await open();
  if (!db || useMemory) { memory[store].clear(); return; }
  try { await withTimeout(wrap(tx(db, store, 'readwrite').clear()), OP_MS, null); }
  catch (e) { memory[store].clear(); }
}

export async function clearAll() {
  const db = await open();
  if (!db || useMemory) { STORES.forEach(s => memory[s].clear()); return; }
  try { for (const s of STORES) await wrap(tx(db, s, 'readwrite').clear()); }
  catch (e) { STORES.forEach(s => memory[s].clear()); }
}

/* هل التخزين الحقيقي مش شغال؟ لو كده كل حاجة في الذاكرة وبتتمسح مع الصفحة */
export function isMemoryOnly() { return useMemory; }
