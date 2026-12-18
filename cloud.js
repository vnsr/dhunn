// Optional online storage: a private bucket at any S3-compatible service (Cloudflare R2, Backblaze B2, Hetzner…).
// The phone talks to the bucket directly with short-lived signed links. There is no server in between.
//   audio/<song id>   the original files          covers/<id>.jpg, covers/<id>-s.jpg   artwork
//   library.json.gz   titles, playlists, favourites and deletions, merged between devices
import * as store from './store.js';

let cfg = null, H = null, etag = null, busy = false, again = false, paused = false, timer = 0, secret = null;
export const status = { phase: '', n: 0, of: 0, error: '', at: 0 };
export const local = new Set();   // ids of songs whose file is on this device
export let pins = new Set();      // what the user wants on this device: s:<id>, album:<key>, playlist:<id>, smart:<name>
export let gone = {};             // id → time of deletion

export const connected = () => !!cfg;
export const where = () => (cfg ? `${cfg.bucket} at ${new URL(cfg.origin).host}` : '');

const te = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hmac = async (key, s) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), te.encode(s));
const rfc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

// AWS Signature Version 4, as a signed link.
export async function sign(method, key, seconds = 43200, c = cfg, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, ''), day = stamp.slice(0, 8), scope = `${day}/${c.region}/s3/aws4_request`;
  const path = '/' + [c.bucket, ...key.split('/')].map(rfc).join('/');
  const query = [['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'], ['X-Amz-Credential', `${c.id}/${scope}`], ['X-Amz-Date', stamp], ['X-Amz-Expires', seconds], ['X-Amz-SignedHeaders', 'host']].map(([k, v]) => `${k}=${rfc(v)}`).join('&');
  const canon = [method, path, query, `host:${new URL(c.origin).host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const text = ['AWS4-HMAC-SHA256', stamp, scope, hex(await crypto.subtle.digest('SHA-256', te.encode(canon)))].join('\n');
  if (secret?.for !== c.secret + scope) {
    let k = te.encode('AWS4' + c.secret);
    for (const p of [day, c.region, 's3', 'aws4_request']) k = await hmac(k, p);
    secret = { for: c.secret + scope, k };
  }
  return `${c.origin}${path}?${query}&X-Amz-Signature=${hex(await hmac(secret.k, text))}`;
}

// Accepts the address as the storage service shows it, with or without the bucket name at the end.
export function parseAddress(address, id, sec) {
  let a = address.trim(); if (!/^https?:/i.test(a)) a = 'https://' + a;
  let u; try { u = new URL(a); } catch { throw new Error('The storage address is not a valid web address.'); }
  if (u.protocol !== 'https:') throw new Error('The storage address must start with https.');
  const bucket = u.pathname.split('/').filter(Boolean)[0];
  if (!bucket) throw new Error('Add the bucket name to the end of the address, like https://…/my-music');
  const h = u.host, region = /r2\.cloudflarestorage\.com$/.test(h) ? 'auto' : /s3[.-]([a-z0-9-]+)\./.exec(h)?.[1] || /^([a-z0-9-]+)\.your-objectstorage\.com$/.exec(h)?.[1] || 'us-east-1';
  return { origin: u.origin, bucket, region, id: id.trim(), secret: sec.trim() };
}

async function call(method, key, { body, headers, ok = [], c = cfg } = {}) {
  let r;
  try { r = await fetch(await sign(method, key, 3600, c), { method, body, headers, cache: 'no-store', referrerPolicy: 'no-referrer' }); }
  catch { throw Object.assign(new Error(navigator.onLine ? 'The online storage did not answer. Check the connection.' : 'No internet connection.'), { net: true }); }
  if (r.ok || ok.includes(r.status)) return r;
  throw Object.assign(new Error(r.status === 403 || r.status === 401 ? 'The online storage refused the keys. They may have expired or been removed.' : `The online storage reported an error (${r.status}).`), { status: r.status });
}

export async function connect(c) {
  const key = 'dhunn-check.txt', body = 'Dhunn connection check ' + Date.now();
  try {
    await call('PUT', key, { body, c });
    if (await (await call('GET', key, { c })).text() !== body) throw new Error('The storage returned something unexpected.');
    await call('DELETE', key, { c });
  } catch (e) {
    if (e.net) throw new Error('Could not reach the bucket from this app. Check the address, and that the CORS policy is saved for this bucket.');
    if (e.status === 403) throw new Error('The keys were refused. They need “Object Read & Write” permission for this bucket.');
    if (e.status === 404) throw new Error('There is no bucket with that name at this address.');
    throw e;
  }
  cfg = c; etag = null; paused = false; await store.setKv('cloud', cfg);
}
export async function disconnect() { cfg = null; etag = null; secret = null; status.phase = status.error = ''; status.at = 0; await store.write({}, { kv: ['cloud'] }); }

// hooks: { songs, covers, lists, wanted(), rekey(song, newId), drop(ids), changed(), arrived(id), status() }
export async function init(hooks) {
  H = hooks;
  const [c, p, g, keys] = await Promise.all([store.get('kv', 'cloud'), store.get('kv', 'pins'), store.get('kv', 'gone'), store.keys('files')]);
  cfg = c || null; pins = new Set(p); gone = g || {}; keys.forEach(k => local.add(k));
}
export const savePins = () => store.setKv('pins', [...pins]);
export async function bury(ids) { const t = Date.now(); ids.forEach(i => { gone[i] = t; }); await store.setKv('gone', gone); }
export const link = id => sign('GET', 'audio/' + id);
export async function fetchSong(s) {
  const b = await (await call('GET', 'audio/' + s.id)).blob();
  if (b.size !== s.size) throw new Error('A download stopped early.');
  return b;
}

export function pause() { paused = true; }
export const isPaused = () => paused;
export function soon(ms = 4000) { if (!cfg) return; clearTimeout(timer); timer = setTimeout(sync, ms); }
export function now() { paused = false; return sync(); }

const SONG = ['id', 'title', 'artist', 'album', 'albumArtist', 'composer', 'genre', 'track', 'disc', 'year', 'lyrics', 'cover', 'dur', 'size', 'file', 'added', 'plays', 'last', 'fav', 'mod', 'peaks'];
const FORMAT = 2; // 1: Dhunn 1.x. Older apps refuse newer files instead of dropping fields they don't know.
const LIST = ['id', 'name', 'ids', 'created', 'mod'];
const only = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const zip = async s => new Blob([await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()], { type: 'application/gzip' });
const unzip = async b => JSON.parse(await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).text());

// Brings the online library and this one together. Newest change to each song or playlist wins.
async function merge(r) {
  const puts = { songs: [], playlists: [] }, drop = []; let differs = false;
  for (const [id, t] of Object.entries(r.gone || {})) if (!(gone[id] >= t)) gone[id] = t;
  for (const [id, t] of Object.entries(gone)) {
    if (!((r.gone || {})[id] >= t)) differs = true;
    const s = H.songs.get(id), l = H.lists.get(id);
    if (s && !((s.mod || 0) > t)) drop.push(id);
    if (l && !((l.mod || 0) > t)) { H.lists.delete(id); await store.write({}, { playlists: [id] }); }
  }
  if (drop.length) await H.drop(drop);
  const twin = new Map(), k = s => `${s.size}|${s.file}|${s.title}`;
  for (const s of H.songs.values()) if (!s.cloud) twin.set(k(s), s);
  const seen = new Map();
  for (const x of r.songs) {
    if (gone[x.id] >= (x.mod || 0)) continue;
    seen.set(x.id, x);
    let s = H.songs.get(x.id);
    if (!s && twin.has(k(x))) { await H.rekey(twin.get(k(x)), x.id); s = H.songs.get(x.id); }
    if (!s) { s = { composer: '', ...only(x, SONG), cloud: 1 }; H.songs.set(s.id, s); puts.songs.push(s); continue; }
    const plays = Math.max(s.plays || 0, x.plays || 0), last = Math.max(s.last || 0, x.last || 0);
    const peaks = s.peaks || x.peaks || '';
    if ((x.mod || 0) > (s.mod || 0)) { Object.assign(s, only(x, SONG), { plays, last, peaks, cloud: 1 }); puts.songs.push(s); }
    else if (!s.cloud || plays !== s.plays || peaks !== (s.peaks || '')) { Object.assign(s, { plays, last, peaks, cloud: 1 }); puts.songs.push(s); }
    if (s.peaks && !x.peaks) differs = true; // a waveform measured here is shared with the other devices
    if ((s.mod || 0) > (x.mod || 0) || s.plays > (x.plays || 0)) differs = true;
  }
  for (const s of H.songs.values()) if (s.cloud && !seen.has(s.id)) differs = true;
  const rl = new Map();
  for (const x of r.playlists) {
    if (gone[x.id] >= (x.mod || 0)) continue;
    rl.set(x.id, x); const l = H.lists.get(x.id);
    if (!l || (x.mod || 0) > (l.mod || 0)) { const n = only(x, LIST); H.lists.set(n.id, n); puts.playlists.push(n); }
  }
  for (const l of H.lists.values()) if (!rl.has(l.id) || (l.mod || 0) > (rl.get(l.id).mod || 0)) differs = true;
  await store.write(puts); await store.setKv('gone', gone);
  return { differs, tints: r.tints || {} };
}

async function pull() {
  const r = await call('GET', 'library.json.gz', { headers: etag ? { 'If-None-Match': etag } : {}, ok: [304, 404] });
  if (r.status === 304) return { same: true };
  if (r.status === 404) return { data: { songs: [], playlists: [], gone: {}, tints: {} }, fresh: true };
  const tag = r.headers.get('etag');
  let data; try { data = await unzip(await r.blob()); } catch { throw new Error('The online library file is damaged. Nothing was changed on this device.'); }
  if (data.app !== 'dhunn' || data.format > FORMAT) throw new Error('The online library was written by a newer version of Dhunn. Update this one first.');
  return { data, tag };
}
async function push() {
  const songs = [...H.songs.values()].filter(s => s.cloud), tints = {};
  songs.forEach(s => { const c = H.covers.get(s.cover); if (c) tints[c.id] = c.tint; });
  const body = await zip(JSON.stringify({ app: 'dhunn', format: FORMAT, songs: songs.map(s => only(s, SONG)), playlists: [...H.lists.values()].map(l => only(l, LIST)), gone, tints }));
  const r = await call('PUT', 'library.json.gz', { body }); etag = r.headers.get('etag');
}

async function pool(jobs, n, fn) {
  const todo = [...jobs]; let err = null;
  await Promise.all(Array.from({ length: n }, async () => { while (todo.length && !err && !paused && cfg) { try { await fn(todo.shift()); } catch (e) { err = e; } } }));
  if (err) throw err;
}
const say = (phase, n = 0, of = 0) => { Object.assign(status, { phase, n, of }); H.status(); };

export async function sync() {
  clearTimeout(timer);
  if (!cfg) return;
  if (busy) { again = true; return; }
  busy = true; status.error = ''; let lock;
  try {
    do {
      again = false; say('sync');
      const p = await pull(); let differs = false, tints = {};
      if (!p.same) { const m = await merge(p.data); etag = p.tag || null; differs = m.differs || p.fresh; tints = m.tints; H.changed(); }
      const t = Date.now(); if (p.same ? stale() : differs) await push();
      lastPush = t;

      const missing = [...new Set([...H.songs.values()].map(s => s.cover))].filter(c => c && !H.covers.has(c));
      await pool(missing, 4, async id => {
        const [a, b] = await Promise.all([call('GET', `covers/${id}.jpg`, { ok: [404] }), call('GET', `covers/${id}-s.jpg`, { ok: [404] })]);
        if (!a.ok || !b.ok) return;
        const c = { id, full: await a.blob(), thumb: await b.blob(), tint: typeof tints[id] === 'object' ? tints[id] : { h: 78, c: 0.05, old: 1 }, up: 1 };
        await store.write({ covers: [c] }); H.covers.set(id, c);
      });
      if (missing.length) H.changed();

      const up = [...H.songs.values()].filter(s => !s.cloud && local.has(s.id)); let n = 0;
      if (up.length) {
        lock ||= await navigator.wakeLock?.request('screen').catch(() => null);
        say('up', 0, up.length);
        try {
          await pool(up, 2, async s => {
            const c = H.covers.get(s.cover);
            if (c && !c.up) { await call('PUT', `covers/${c.id}.jpg`, { body: c.full }); await call('PUT', `covers/${c.id}-s.jpg`, { body: c.thumb }); c.up = 1; await store.write({ covers: [c] }); }
            const blob = await store.get('files', s.id);
            if (!blob || !H.songs.has(s.id)) return;
            await call('PUT', 'audio/' + s.id, { body: blob });
            if (!H.songs.has(s.id)) { await call('DELETE', 'audio/' + s.id); return; }
            s.cloud = 1; await store.write({ songs: [s] }); say('up', ++n, up.length);
            if (n % 25 === 0) await push();
          });
        } finally { if (n) await push(); }
      }

      const trash = (await store.get('kv', 'trash')) || [];
      if (trash.length) { await pool(trash, 4, k => call('DELETE', k, { ok: [404] })); if (!paused) await store.setKv('trash', []); }

      const want = H.wanted(), down = [...want].map(i => H.songs.get(i)).filter(s => s?.cloud && !local.has(s.id)); n = 0;
      if (down.length) {
        lock ||= await navigator.wakeLock?.request('screen').catch(() => null);
        say('down', 0, down.length);
        await pool(down, 2, async s => {
          if (!H.songs.has(s.id) || !H.wanted().has(s.id)) return;
          const b = await fetchSong(s); await store.write({ files: [[b, s.id]] }); local.add(s.id); say('down', ++n, down.length); H.arrived(s.id);
        });
      }
      status.at = Date.now();
    } while (again && !paused && cfg);
  } catch (e) {
    console.warn(e);
    status.error = e?.name === 'QuotaExceededError' ? 'This device is full. Remove some songs from it to keep others offline.' : e.message;
    if (e.net && cfg && !document.hidden) soon(60000);
  }
  lock?.release?.().catch(() => {});
  busy = false; say('');
}
// With an unchanged online copy, only upload ours if something here changed since the last upload.
let lastPush = 0;
function stale() { return [...H.songs.values()].some(s => s.cloud && Math.max(s.mod || 0, s.last || 0, s.pk || 0) > lastPush) || [...H.lists.values()].some(l => (l.mod || 0) > lastPush) || Object.values(gone).some(t => t > lastPush); }

export async function coverUp(id) {
  const c = H.covers.get(id); if (!c || c.up) return;
  await call('PUT', `covers/${id}.jpg`, { body: c.full }); await call('PUT', `covers/${id}-s.jpg`, { body: c.thumb }); c.up = 1; await store.write({ covers: [c] });
}
export async function discard(ids, covers) {
  if (!cfg) return;
  const t = (await store.get('kv', 'trash')) || [];
  await store.setKv('trash', [...t, ...ids.map(i => 'audio/' + i), ...covers.flatMap(c => [`covers/${c}.jpg`, `covers/${c}-s.jpg`])]);
}
