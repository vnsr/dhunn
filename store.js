// Everything lives in this phone's own database (IndexedDB). Nothing is uploaded.
let db;
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function open() {
  const r = indexedDB.open('dhunn', 1);
  r.onupgradeneeded = () => {
    const d = r.result;
    d.createObjectStore('songs', { keyPath: 'id' });
    d.createObjectStore('files');
    d.createObjectStore('covers', { keyPath: 'id' });
    d.createObjectStore('playlists', { keyPath: 'id' });
    d.createObjectStore('kv');
  };
  db = await req(r);
  db.onversionchange = () => db.close();
}

export const get = (s, k) => req(db.transaction(s).objectStore(s).get(k));
export const keys = s => req(db.transaction(s).objectStore(s).getAllKeys());
export const all = s => req(db.transaction(s).objectStore(s).getAll());

// write({ songs: [a, b], files: [[blob, key]] }, { songs: [id] }) puts and deletes in one transaction.
export function write(puts = {}, dels = {}) {
  const names = [...new Set([...Object.keys(puts), ...Object.keys(dels)])];
  return new Promise((ok, no) => {
    const tx = db.transaction(names, 'readwrite');
    tx.oncomplete = () => ok();
    tx.onerror = tx.onabort = () => no(tx.error || new Error('Could not save'));
    for (const [s, rows] of Object.entries(puts)) for (const r of rows) Array.isArray(r) ? tx.objectStore(s).put(...r) : tx.objectStore(s).put(r);
    for (const [s, keys] of Object.entries(dels)) for (const k of keys) tx.objectStore(s).delete(k);
  });
}
export const setKv = (k, v) => write({ kv: [[v, k]] });
export function wipe() {
  return new Promise((ok, no) => {
    const names = [...db.objectStoreNames], tx = db.transaction(names, 'readwrite');
    names.forEach(n => tx.objectStore(n).clear());
    tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error);
  });
}
