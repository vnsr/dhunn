// Everything lives in this device's own database (IndexedDB).
let db;
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

// Version 2 adds the listening log. Version 1 libraries are kept as they are.
export async function open() {
  const r = indexedDB.open('dhunn', 2);
  r.onupgradeneeded = () => {
    const d = r.result, have = n => d.objectStoreNames.contains(n);
    if (!have('songs')) d.createObjectStore('songs', { keyPath: 'id' });
    if (!have('files')) d.createObjectStore('files');
    if (!have('covers')) d.createObjectStore('covers', { keyPath: 'id' });
    if (!have('playlists')) d.createObjectStore('playlists', { keyPath: 'id' });
    if (!have('kv')) d.createObjectStore('kv');
    if (!have('log')) d.createObjectStore('log', { autoIncrement: true });
  };
  r.onblocked = () => console.warn('Another Dhunn window is open with an older version.');
  db = await req(r);
  db.onversionchange = () => { db.close(); location.reload(); };
}

export const get = (s, k) => req(db.transaction(s).objectStore(s).get(k));
export const keys = s => req(db.transaction(s).objectStore(s).getAllKeys());
export const all = s => req(db.transaction(s).objectStore(s).getAll());

// write({ songs: [a, b], files: [[blob, key]] }, { songs: [id] }) puts and deletes in one transaction.
export function write(puts = {}, dels = {}) {
  const names = [...new Set([...Object.keys(puts), ...Object.keys(dels)])];
  if (!names.length) return Promise.resolve();
  return new Promise((ok, no) => {
    const tx = db.transaction(names, 'readwrite');
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error || new Error('Could not save'));
    for (const [s, rows] of Object.entries(puts)) for (const r of rows) Array.isArray(r) ? tx.objectStore(s).put(...r) : tx.objectStore(s).put(r);
    for (const [s, ks] of Object.entries(dels)) for (const k of ks) tx.objectStore(s).delete(k);
  });
}
export const setKv = (k, v) => write({ kv: [[v, k]] });
export const log = entry => write({ log: [entry] });

export function wipe() {
  return new Promise((ok, no) => {
    const names = [...db.objectStoreNames], tx = db.transaction(names, 'readwrite');
    names.forEach(n => tx.objectStore(n).clear());
    tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error);
  });
}
