/* تخزين محلي — IndexedDB مع بديل في الذاكرة لو المتصفح رافض */
const DB_NAME = 'siraj';
const DB_VER = 1;
const STORES = ['kv', 'reflections', 'saves'];
let dbPromise = null;
const memory = { kv: new Map(), reflections: new Map(), saves: new Map() };
let useMemory = false;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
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
    const v = await wrap(tx(db, 'kv', 'readonly').get(key));
    return v === undefined ? fallback : v;
  } catch (e) { return fallback; }
}

export async function kvSet(key, value) {
  const db = await open();
  if (!db || useMemory) { memory.kv.set(key, value); return; }
  try { await wrap(tx(db, 'kv', 'readwrite').put(value, key)); }
  catch (e) { memory.kv.set(key, value); }
}

export async function put(store, value) {
  const db = await open();
  if (!db || useMemory) { memory[store].set(value.id, value); return; }
  try { await wrap(tx(db, store, 'readwrite').put(value)); }
  catch (e) { memory[store].set(value.id, value); }
}

export async function all(store) {
  const db = await open();
  if (!db || useMemory) return [...memory[store].values()];
  try { return (await wrap(tx(db, store, 'readonly').getAll())) || []; }
  catch (e) { return [...memory[store].values()]; }
}

export async function del(store, id) {
  const db = await open();
  if (!db || useMemory) { memory[store].delete(id); return; }
  try { await wrap(tx(db, store, 'readwrite').delete(id)); }
  catch (e) { memory[store].delete(id); }
}

export async function clear(store) {
  const db = await open();
  if (!db || useMemory) { memory[store].clear(); return; }
  try { await wrap(tx(db, store, 'readwrite').clear()); }
  catch (e) { memory[store].clear(); }
}

export async function clearAll() {
  const db = await open();
  if (!db || useMemory) { STORES.forEach(s => memory[s].clear()); return; }
  try { for (const s of STORES) await wrap(tx(db, s, 'readwrite').clear()); }
  catch (e) { STORES.forEach(s => memory[s].clear()); }
}
