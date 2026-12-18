import * as store from './store.js';
import * as P from './player.js';
import * as C from './cloud.js';
import { readTags, parseLrc } from './tags.js';
import { buildIndex, artistOf, artistsOf, composersOf, plain, order, albumKey, total, initial, clock, span, count, size, decadeOf } from './lib.js';
import { keys as wordsOf, rank } from './search.js';
import { spread, radio, mixes as makeMixes, leadArtist, hash } from './mixes.js';
import { palette, tintOf, hex, GOLD } from './palette.js';
import * as W from './wave.js';
import * as Lyr from './lyrics.js';
import { parse as parsePlaylist, match as matchTracks } from './importers.js';

const VERSION = '2.0.2';
self.DHUNN_VERSION = VERSION;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const enc = encodeURIComponent;
const uid = () => crypto.randomUUID();
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const DAY = 864e5;

/* ---------- icons ---------- */
const dot = (x, y, r = 1.7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
const I = {
  home: '<path d="M4.5 10.2 12 4l7.5 6.2V19a1 1 0 0 1-1 1H15v-5.5H9V20H5.5a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4.2 4.2"/>',
  library: '<path d="M5 4.5v15M9.5 4.5v15M14 5l5 14.5"/>',
  settings: '<path d="M4 8h9M17.5 8H20M4 16h2.5M11 16h9"/><circle cx="15.3" cy="8" r="2.2"/><circle cx="8.7" cy="16" r="2.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="m14.5 5-7 7 7 7"/>', down: '<path d="m5.5 9 6.5 6.5L18.5 9"/>', x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  more: dot(5.5, 12) + dot(12, 12) + dot(18.5, 12),
  play: '<path d="M8 5.6v12.8a1 1 0 0 0 1.53.85l10.1-6.4a1 1 0 0 0 0-1.7L9.53 4.75A1 1 0 0 0 8 5.6z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6.6" y="5" width="3.6" height="14" rx="1.1" fill="currentColor" stroke="none"/><rect x="13.8" y="5" width="3.6" height="14" rx="1.1" fill="currentColor" stroke="none"/>',
  next: '<path d="M5.5 6.3v11.4a.9.9 0 0 0 1.4.75l8.4-5.7a.9.9 0 0 0 0-1.5L6.9 5.55a.9.9 0 0 0-1.4.75z" fill="currentColor" stroke="none"/><path d="M18.6 5.6v12.8"/>',
  prev: '<path d="M18.5 6.3v11.4a.9.9 0 0 1-1.4.75l-8.4-5.7a.9.9 0 0 1 0-1.5l8.4-5.7a.9.9 0 0 1 1.4.75z" fill="currentColor" stroke="none"/><path d="M5.4 5.6v12.8"/>',
  shuffle: '<path d="M3.5 7.5h3.2c4.6 0 5.4 9 10.6 9h3.2M3.5 16.5h3.2c1.5 0 2.6-.9 3.4-2.1M13.9 9.6c.8-1.2 1.9-2.1 3.4-2.1h3.2M18 5l2.5 2.5L18 10M18 14l2.5 2.5L18 19"/>',
  repeat: '<path d="M4 11V9.5A2.5 2.5 0 0 1 6.5 7H19M16.5 4.5 19 7l-2.5 2.5M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H5M7.5 14.5 5 17l2.5 2.5"/>',
  heart: '<path d="M12 19.3S4.2 14.7 4.2 9.3A4.2 4.2 0 0 1 12 7.1a4.2 4.2 0 0 1 7.8 2.2c0 5.4-7.8 10-7.8 10z"/>',
  moon: '<path d="M19.3 14.6A7.8 7.8 0 0 1 9.4 4.7a7.8 7.8 0 1 0 9.9 9.9z"/>',
  words: '<path d="M5 6.5h14M5 11.5h9.5M5 16.5h12"/>',
  queue: '<path d="M4 6h16M4 11h16M4 16h7.5M15 14v6l5-3z"/>',
  grip: '<path d="M6 9.5h12M6 14.5h12"/>', check: '<path d="m5.5 12.5 4.2 4.2L18.5 7.5"/>',
  sort: '<path d="M8 5v14M4.5 15.5 8 19l3.5-3.5M14 7h6M14 12h4.5M14 17h3"/>',
  save: '<circle cx="12" cy="12" r="8.3"/><path d="M12 7.6v8M8.8 12.6l3.2 3.2 3.2-3.2"/>',
  airplay: '<path d="M7.2 16.5H5.6A1.6 1.6 0 0 1 4 14.9V6.6A1.6 1.6 0 0 1 5.6 5h12.8A1.6 1.6 0 0 1 20 6.6v8.3a1.6 1.6 0 0 1-1.6 1.6h-1.6"/><path d="m12 14 4.3 5.5H7.7z" fill="currentColor" stroke="none"/>',
  car: '<path d="M4.8 16.5v-4.4l2-5.1h10.4l2 5.1v4.4zM4.8 16.5v2.3M19.2 16.5v2.3M5.5 12h13"/>' + dot(8.3, 14.3, 1) + dot(15.7, 14.3, 1),
  radio: dot(12, 12, 1.8) + '<path d="M8.3 8.3a5.2 5.2 0 0 0 0 7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4M5.4 5.4a9.3 9.3 0 0 0 0 13.2M18.6 5.4a9.3 9.3 0 0 1 0 13.2"/>',
  chart: '<path d="M5 19.5v-7M10 19.5V5M15 19.5v-9.5M20 19.5v-4.5"/>',
  edit: '<path d="M5 19h3.4L18.6 8.8a2.1 2.1 0 0 0-3-3L5.4 16z"/><path d="m14.2 7.4 2.9 2.9"/>',
  share: '<path d="M12 4.5v10.5M8.2 8.2 12 4.4l3.8 3.8M5.5 12.5v6a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-6"/>',
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12.5h8L17 7"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4.3l2.8 1.7"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.9 11.7 3.4 3.4 0 0 0 7 18.5z"/>',
  import: '<path d="M12 4.5V15M8.2 11.3 12 15.1l3.8-3.8M5.5 13.5v5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-5"/>',
};
const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const btn = (act, ic, label, data = '', c = '') => `<button class="ic ${c}" data-act="${act}" ${data} aria-label="${esc(label)}">${icon(ic)}</button>`;
const go = (act, ic, label, c = '', data = '') => `<button class="go ${c}" data-act="${act}" ${data}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;

/* ---------- state ---------- */
const songs = new Map(), covers = new Map(), lists = new Map();
let ix = buildIndex([]);
const set = { backdrop: 'art', theme: 'dark', sort: 'title', albumSort: 'name', libTab: 'playlists', here: false, lyricsAuto: false };
let recents = [], searches = [], monthPlays = new Map();
let query = '', picked = null, reordering = false, panel = 'cover', job = null, statRange = 'month', allResults = false;
const index = () => { ix = buildIndex([...songs.values()]); mixCache = null; };

/* ---------- artwork and colour ---------- */
const sleeves = new Map();
// Songs without artwork get a sleeve made from their name: grooves around a point, in a colour of its own.
function sleeve(name) {
  const h = hash(plain(name) || '·'), hue = h % 360, rings = 3 + ((h >>> 9) % 4), cx = 18 + ((h >>> 13) % 64), cy = 18 + ((h >>> 19) % 64);
  const key = `${hue}/${rings}/${cx}/${cy}`;
  if (!sleeves.has(key)) {
    const a = hex(0.5, 0.12, hue), b = hex(0.25, 0.07, (hue + 40) % 360), line = hex(0.9, 0.06, hue);
    let g = ''; for (let i = 1; i <= rings; i++) g += `<circle cx="${cx}" cy="${cy}" r="${i * 13 + 4}"/>`;
    sleeves.set(key, 'data:image/svg+xml,' + enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><g fill="none" stroke="${line}" stroke-opacity=".5" stroke-width=".6">${g}</g><circle cx="${cx}" cy="${cy}" r="1.8" fill="${line}"/></svg>`));
  }
  return { url: sleeves.get(key), tint: { h: hue, c: 0.1 } };
}
const nameOf = o => o.album || o.name || o.title || '';
function coverUrl(id, full) {
  const c = covers.get(id); if (!c) return null;
  return full ? (c.fullUrl ||= URL.createObjectURL(c.full)) : (c.thumbUrl ||= URL.createObjectURL(c.thumb));
}
const art = (o, full) => (o.cover && coverUrl(o.cover, full)) || sleeve(nameOf(o)).url;
function tintFor(o) {
  if (!o) return GOLD;
  const t = o.cover && covers.get(o.cover)?.tint;
  return t && typeof t === 'object' && !t.old ? t : sleeve(nameOf(o)).tint;
}
const img = (o, cls = '', full) => `<img class="art ${cls}" src="${art(o, full)}" alt="" decoding="async" draggable="false"${o.cover ? ` data-c="${o.cover}" data-fb="${sleeve(nameOf(o)).url}"${full ? ' data-full="1"' : ''}` : ''}>`;
// iPhone Safari sometimes loses pictures kept in the app's database. Read the picture again; if that fails too, draw a sleeve.
document.addEventListener('error', async e => {
  const el = e.target; if (el.tagName !== 'IMG' || !el.dataset.c || el.dataset.tried) return;
  el.dataset.tried = 1;
  const c = covers.get(el.dataset.c), full = !!el.dataset.full;
  try {
    const b = await (full ? c.full : c.thumb).arrayBuffer();
    const url = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
    if (full) c.fullUrl = url; else c.thumbUrl = url;
    el.src = url;
  } catch { el.src = el.dataset.fb || sleeve('').url; }
}, true);

async function pixels(src, px) {
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement('canvas'); c.width = c.height = px;
  const m = Math.min(im.naturalWidth, im.naturalHeight), g = c.getContext('2d');
  g.drawImage(im, (im.naturalWidth - m) / 2, (im.naturalHeight - m) / 2, m, m, 0, 0, px, px);
  return c;
}
async function makeCover(pic) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', pic.data));
  const id = [...digest.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('');
  if (covers.has(id)) return id;
  const url = URL.createObjectURL(new Blob([pic.data], { type: pic.mime || 'image/jpeg' }));
  try {
    const blob = async n => { const c = await pixels(url, n); return new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86)); };
    const small = (await pixels(url, 16)).getContext('2d').getImageData(0, 0, 16, 16).data;
    const c = { id, full: await blob(720), thumb: await blob(180), tint: tintOf(small) };
    await store.write({ covers: [c] }); covers.set(id, c);
    return id;
  } catch (e) { if (e?.name === 'QuotaExceededError') throw e; return ''; } finally { URL.revokeObjectURL(url); }
}
// Covers saved by version 1 kept a different colour format. Measure them again, quietly.
async function retint() {
  for (const c of covers.values()) {
    if (c.tint && typeof c.tint === 'object' && !c.tint.old) continue;
    try { c.tint = tintOf((await pixels(coverUrl(c.id), 16)).getContext('2d').getImageData(0, 0, 16, 16).data); }
    catch { c.tint = { ...GOLD }; }
    await store.write({ covers: [c] }).catch(() => {});
  }
}

let tint = GOLD, photo = null; // photo: { url, tint } for a background picture of your own
const SPACE = { h: 272, c: 0.13 };
const isDark = () => set.backdrop === 'space' || set.theme === 'dark' || (set.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
// Background: the artwork colour of what is playing, a field of stars, or a photo of your own.
function backdrop() {
  const b = $('#backdrop'), kind = set.backdrop === 'photo' && !photo ? 'art' : set.backdrop;
  document.documentElement.dataset.backdrop = kind;
  b.style.backgroundImage = kind === 'space' ? `url(${stars()})` : kind === 'photo' ? `url(${photo.url})` : '';
}
let starUrl = '';
function stars() {
  if (starUrl) return starUrl;
  const c = document.createElement('canvas'); c.width = 900; c.height = 1600;
  const g = c.getContext('2d'), rand = (() => { let a = 7; return () => ((a = Math.imul(a ^ (a >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296; })();
  const neb = (x, y, r, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'transparent'); g.fillStyle = gr; g.fillRect(0, 0, 900, 1600); };
  g.fillStyle = '#07060f'; g.fillRect(0, 0, 900, 1600);
  neb(180, 380, 520, 'rgba(98, 60, 190, .38)'); neb(760, 1100, 600, 'rgba(30, 90, 170, .32)'); neb(520, 1500, 420, 'rgba(170, 60, 140, .22)');
  for (let i = 0; i < 900; i++) {
    const x = rand() * 900, y = rand() * 1600, r = rand() < 0.94 ? rand() * 0.9 + 0.3 : rand() * 1.6 + 1;
    g.globalAlpha = 0.35 + rand() * 0.65; g.fillStyle = rand() < 0.15 ? '#cfd8ff' : rand() < 0.1 ? '#ffe3c4' : '#ffffff';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return (starUrl = c.toDataURL('image/jpeg', 0.86));
}
async function loadPhoto() {
  const p = await store.get('kv', 'photo');
  if (p?.data) photo = { url: URL.createObjectURL(new Blob([p.data], { type: 'image/jpeg' })), tint: p.tint };
}
async function setPhoto(f) {
  const url = URL.createObjectURL(f);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85)), data = await blob.arrayBuffer();
    const t = tintOf((await pixels(url, 16)).getContext('2d').getImageData(0, 0, 16, 16).data);
    await store.setKv('photo', { data, tint: t }); // kept as bytes: iPhone Safari can lose stored picture files
    if (photo) URL.revokeObjectURL(photo.url);
    photo = { url: URL.createObjectURL(new Blob([data], { type: 'image/jpeg' })), tint: t };
    set.backdrop = 'photo'; saveSet(); backdrop(); paint(); render();
  } catch { toast('That picture could not be read'); } finally { URL.revokeObjectURL(url); }
}
// The whole interface takes its colour from the artwork of what is playing.
function paint(t = tint) {
  tint = t;
  const p = palette(t, isDark()), r = document.documentElement;
  // With a starfield or a photo, surfaces take the background's colour; buttons still follow the music.
  const base = set.backdrop === 'space' ? SPACE : set.backdrop === 'photo' && photo ? photo.tint : null;
  if (base) { const q = palette(base, isDark()); for (const k of ['bg', 'raised', 'high', 'line', 'text', 'soft', 'faint', 'glass']) p[k] = q[k]; }
  for (const [k, v] of Object.entries(p)) r.style.setProperty('--' + k, v);
  const was = r.dataset.theme; r.dataset.theme = isDark() ? 'dark' : 'light';
  $('meta[name=theme-color]').content = p.bg;
  Wave.recolor();
  if (was && was !== r.dataset.theme && $('#view').style.getPropertyValue('--accent')) render();
}

/* ---------- library ---------- */
const SMART = {
  fav: ['Favourites', a => a.filter(s => s.fav).sort((x, y) => y.fav - x.fav)],
  played: ['Recently played', a => a.filter(s => s.last).sort((x, y) => y.last - x.last).slice(0, 100)],
  added: ['Recently added', a => a.sort((x, y) => (y.added || 0) - (x.added || 0) || order(x.title, y.title)).slice(0, 100)],
  top: ['Most played', a => a.filter(s => s.plays).sort((x, y) => y.plays - x.plays || order(x.title, y.title)).slice(0, 100)],
  dusty: ['Not played lately', a => a.filter(s => (s.last || s.added || 0) < Date.now() - 30 * DAY).sort((x, y) => (x.last || 0) - (y.last || 0)).slice(0, 100)],
};
SMART.recent = SMART.added; // name used by version 1
const smart = k => SMART[k][1]([...songs.values()]);

let mixCache = null, mixDay = '';
const builtMixes = new Map();
function mixesNow() {
  const day = new Date().toISOString().slice(0, 10);
  if (!mixCache || mixDay !== day) {
    mixDay = day; builtMixes.clear();
    mixCache = new Map(makeMixes([...songs.values()], ix, { lists: [...lists.values()], played: monthPlays }).map(m => [m.key, m]));
  }
  return mixCache;
}
function mixIds(key) {
  const m = mixesNow().get(key); if (!m) return null;
  if (!builtMixes.has(key)) builtMixes.set(key, m.build().filter(id => songs.has(id)));
  return builtMixes.get(key);
}

const offlineOnly = () => set.here && C.connected();
const pool = () => [...songs.values()].filter(s => !offlineOnly() || C.local.has(s.id));
const hasHere = g => !offlineOnly() || g.songs.some(s => C.local.has(s.id));
const ready = id => C.local.has(id) || (!!songs.get(id)?.cloud && C.connected() && navigator.onLine);

// Songs to keep on this device, from everything the user switched on.
function wanted() {
  const out = new Set();
  for (const p of C.pins) {
    const i = p.indexOf(':'), t = p.slice(0, i), k = p.slice(i + 1);
    const g = { album: ix.albums, artist: ix.artists, composer: ix.composers, decade: ix.decades, genre: ix.genres }[t];
    if (t === 's') out.add(k);
    else if (g) g.get(k)?.songs.forEach(s => out.add(s.id));
    else if (t === 'playlist') lists.get(k)?.ids.forEach(x => out.add(x));
    else if (t === 'smart' && SMART[k]) smart(k).forEach(s => out.add(s.id));
  }
  return out;
}
// Removes downloaded files nobody asked to keep. A file not yet safely online is never touched.
async function tidy(ids) {
  const keep = wanted(), out = ids.filter(i => !keep.has(i) && C.local.has(i) && songs.get(i)?.cloud);
  await store.write({}, { files: out }); out.forEach(i => C.local.delete(i));
  return out.length;
}

const searchCache = new WeakMap();
function fieldsOf(s) {
  let f = searchCache.get(s);
  if (!f) searchCache.set(s, f = [[wordsOf(s.title), 3], [artistsOf(s).flatMap(wordsOf), 2], [wordsOf(s.album), 1.4], [composersOf(s).flatMap(wordsOf), 1.4], [wordsOf(s.genre), 1]]);
  return f;
}
const lyricCache = new WeakMap();
function lyricWords(s) {
  let f = lyricCache.get(s);
  if (!f || f.src !== s.lyrics) lyricCache.set(s, f = { src: s.lyrics, w: [[[...new Set(wordsOf((s.lyrics || '').replace(/\[[^\]]*\]/g, ' ')))], 1]] });
  return f.w;
}
const saveSong = (...ss) => { const t = Date.now(); ss.forEach(s => { s.mod = t; searchCache.delete(s); }); C.soon(); return store.write({ songs: ss }); };
const saveList = l => { l.mod = Date.now(); C.soon(); return store.write({ playlists: [l] }); };

/* ---------- building blocks ---------- */
const ROW = 64;
let shown = {}, virt = null;
const kept = s => (C.connected() && C.local.has(s.id) ? icon('save', 'kept') : '');
const eq = '<i class="eq" aria-hidden="true"><b></b><b></b><b></b></i>';

function row(s, i, o = {}, y) {
  const l = o.list || 'main', now = P.current()?.id === s.id;
  const lead = o.numbers ? `<span class="no">${s.track || i + 1}</span>` : `<span class="pic">${img(s)}${now ? eq : ''}</span>`;
  const end = picked ? `<span class="tick">${icon('check')}</span>`
    : o.edit ? btn('unlist', 'x', 'Remove ' + s.title, `data-id="${s.id}"`) + `<span class="grip" data-grip>${icon('grip')}</span>`
    : `<span class="len">${s.dur ? clock(s.dur) : ''}</span>${btn('songmenu', 'more', 'More for ' + s.title, `data-id="${s.id}"`)}`;
  return `<div class="row${now ? ' now' : ''}${picked?.has(s.id) ? ' sel' : ''}${ready(s.id) ? '' : ' away'}" data-id="${s.id}"${y == null ? '' : ` style="transform:translateY(${y}px)"`}>` +
    `<div class="fg"><button class="hit" data-act="${picked ? 'pick' : 'play'}" data-l="${l}" data-i="${i}" ${picked ? `aria-pressed="${picked.has(s.id)}"` : ''}>${lead}` +
    `<span class="tx"><b>${esc(s.title)}</b><span>${kept(s)}${esc(o.sub ? o.sub(s) : artistOf(s))}</span></span></button>${end}</div></div>`;
}
// Long lists only draw the rows on screen.
function rows(list, o = {}) {
  const l = o.list || 'main'; shown[l] = list.map(s => s.id);
  if (list.length > 120 && !o.edit) {
    virt = { list, o, from: -1, to: -1 };
    return `<div class="rows virtual" data-list="${l}" style="height:${list.length * ROW}px"></div>`;
  }
  return `<div class="rows" data-list="${l}">${list.map((s, i) => row(s, i, o)).join('')}</div>`;
}
function paintVirtual(force) {
  const el = $('#view .rows.virtual');
  if (!virt || !el) return;
  const v = $('#view'), top = el.offsetTop;
  const from = Math.max(0, Math.floor((v.scrollTop - top) / ROW) - 6);
  const to = Math.min(virt.list.length, Math.ceil((v.scrollTop - top + v.clientHeight) / ROW) + 6);
  if (!force && from === virt.from && to === virt.to) return;
  virt.from = from; virt.to = to;
  let html = ''; for (let i = from; i < to; i++) html += row(virt.list[i], i, virt.o, i * ROW);
  el.innerHTML = html;
}

const tile = (href, o, sub, cls = '') => `<a class="tile ${cls}" href="${href}">${img(o)}<b>${esc(o.name)}</b><span>${esc(sub)}</span></a>`;
const albumTile = a => tile(link('album', a.key), a, a.artist);
const shelf = items => `<div class="shelf">${items.join('')}</div>`;
const line = (href, pic, name, sub) => `<a class="row link" href="${href}"><div class="fg"><span class="hit"><span class="pic">${pic}</span><span class="tx"><b>${esc(name)}</b><span>${esc(sub)}</span></span></span></div></a>`;
function mosaic(list, cls = '') {
  const cs = [...new Set(list.map(s => s.cover).filter(Boolean))].slice(0, 4);
  if (cs.length < 4) return img(list.find(s => s.cover) || list[0] || { name: '' }, cls);
  return `<span class="art mosaic ${cls}">${cs.map(c => `<img src="${coverUrl(c)}" data-c="${c}" data-fb="${sleeve(c).url}" alt="" draggable="false">`).join('')}</span>`;
}
const listSongs = l => l.ids.map(i => songs.get(i)).filter(Boolean);
const blank = (h, p, b = '') => `<div class="blank"><h2>${h}</h2><p>${p}</p>${b}</div>`;
const heads = (h, href) => `<h2 class="sec">${href ? `<a href="${href}">${h}</a>` : h}</h2>`;
function mixArt(m) {
  const t = tintFor(m), c1 = hex(0.52, 0.13, t.h), c2 = hex(0.24, 0.08, (t.h + 38) % 360);
  if (m.kind === 'decade') return `<span class="art mix decade" style="--c1:${c1};--c2:${c2}"><b>${esc(m.label)}</b></span>`;
  if (m.kind === 'artist') return `<span class="art mix person" style="--c1:${c1};--c2:${c2}">${img(m)}</span>`;
  return `<span class="art mix" style="--c1:${c1};--c2:${c2}">${mosaic(m.songs)}</span>`;
}
const mixCard = m => `<a class="tile card" href="${link('mix', m.key)}">${mixArt(m)}<b>${esc(m.name)}</b><span>${m.kind === 'artist' ? 'With similar music' : count(mixIds(m.key).length, 'song')}</span></a>`;

// The "keep on this device" switch for albums, playlists and other collections.
function keeper(pin, list) {
  if (!C.connected() || !list.length) return '';
  const on = C.pins.has(pin), n = list.filter(s => C.local.has(s.id)).length;
  return `<button class="switch" role="switch" aria-checked="${on}" data-act="keep" data-pin="${esc(pin)}"><span class="tx"><b>Keep on this device</b><span>${n === list.length ? 'Plays without internet' : n ? `${n} of ${list.length} on this device` : 'Streams from your online storage'}</span></span><i></i></button>`;
}

/* ---------- routes ---------- */
const TABS = ['home', 'search', 'library'];
function route() {
  const [t, page = '', ...rest] = (location.hash.slice(1) || 'home').split('/');
  return { tab: TABS.includes(t) ? t : 'home', page, arg: decodeURIComponent(rest.join('/')) };
}
const link = (page, arg = '') => `#${route().tab}/${page}${arg !== '' ? '/' + enc(arg) : ''}`;
const ctxHere = name => ({ name, href: location.hash || '#home' });

/* ---------- screens ---------- */
const screens = {
  home() {
    const head = btn('add', 'plus', 'Add music') + btn('nav', 'settings', 'Settings', 'data-to="settings"');
    if (!songs.size) return { title: 'dhunn', brand: true, head, body: install() + welcome() };
    let b = install() + `<div class="run">${go('shuffleall', 'shuffle', 'Shuffle all')}${smart('fav').length ? go('playfav', 'heart', 'Favourites', 'alt') : ''}</div>`;
    const back = recents.map(contextOf).filter(Boolean).slice(0, 6);
    if (back.length >= 2) b += heads('Jump back in') + `<div class="quick">${back.map(c => `<a href="${c.href}">${c.pic}<b>${esc(c.name)}</b></a>`).join('')}</div>`;
    const ms = [...mixesNow().values()];
    if (ms.length) b += heads('Your mixes') + shelf(ms.map(mixCard));
    const latest = [...ix.albums.values()].filter(hasHere).sort((a, b2) => b2.added - a.added).slice(0, 12);
    if (latest.length) b += heads('New in your library') + shelf(latest.map(albumTile));
    const top = smart('top').slice(0, 5);
    b += top.length ? heads('Most played', link('smart', 'top')) + rows(top, { list: 'top', sub: s => `${artistOf(s)}, ${count(s.plays, 'play')}` })
      : heads('Recently added', link('smart', 'added')) + rows(smart('added').slice(0, 6), { list: 'added' });
    b += `<a class="pulse" href="#home/stats">${icon('chart')}<span id="pulse">Your listening</span></a>`;
    return { title: 'dhunn', brand: true, head, body: b, after: pulse };
  },

  search() {
    const sub = `<label class="find">${icon('search')}<input id="q" type="search" placeholder="Songs, artists, albums, lyrics" value="${esc(query)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search your music"></label>`;
    return { title: 'Search', sub, body: searchBody() };
  },

  library() {
    const t = set.libTab, have = { composers: ix.composers.size > 0 };
    const tabs = [['playlists', 'Playlists'], ['albums', 'Albums'], ['artists', 'Artists'], ['songs', 'Songs'], ['composers', 'Composers']].filter(([k]) => have[k] !== false);
    const sub = `<div class="chips" role="tablist">${tabs.map(([k, n]) => `<button class="chip" role="tab" aria-selected="${t === k}" data-act="lib" data-t="${k}">${n}</button>`).join('')}` +
      (C.connected() ? `<button class="chip here" data-act="only" aria-pressed="${set.here}">${icon('save')}On device</button>` : '') + '</div>';
    const head = (t === 'songs' || t === 'albums' ? btn('sort', 'sort', 'Sort and select') : '') + btn('add', 'plus', 'Add music');
    return { title: 'Library', head, sub, body: libraryBody(t) };
  },

  album(k) {
    const a = ix.albums.get(k); if (!a) return gone('This album is no longer in your library');
    return detail({ title: a.name, pic: img(a, 'hero-art', true), by: a.artist, byHref: ix.artists.has(plain(a.artist)) ? link('artist', plain(a.artist)) : '', meta: [a.year, count(a.songs.length, 'song'), span(total(a.songs))], pin: 'album:' + k, list: a.songs, numbers: true, ctx: a.name, tint: tintFor(a) });
  },
  artist(k) { return person(ix.artists.get(k), 'artist', k, 'Artist'); },
  composer(k) { return person(ix.composers.get(k), 'composer', k, 'Composer'); },
  decade(k) {
    const d = ix.decades.get(k); if (!d) return gone('No songs from this decade');
    const list = [...d.songs].sort((x, y) => (x.year - y.year) || order(x.title, y.title));
    return detail({ title: d.name, pic: mixArt({ kind: 'decade', label: `’${k.slice(2)}s`, cover: d.cover, name: d.name }), meta: [count(list.length, 'song'), span(total(list))], pin: 'decade:' + k, list, ctx: d.name, sub: s => `${artistOf(s)}, ${s.year}`, tint: tintFor(d) });
  },
  genre(k) {
    const g = ix.genres.get(k); if (!g) return gone('No songs in this genre');
    return detail({ title: g.name, pic: mosaic(g.songs, 'hero-art'), meta: [count(g.songs.length, 'song'), span(total(g.songs))], pin: 'genre:' + k, list: g.songs, ctx: g.name, tint: tintFor(g) });
  },
  playlist(id) {
    const l = lists.get(id); if (!l) return gone('This playlist was deleted');
    const list = listSongs(l);
    const head = reordering ? `<button class="text" data-act="reorder">Done</button>` : btn('fill', 'plus', 'Add songs', `data-id="${id}"`) + btn('listmenu', 'more', 'Playlist options');
    return detail({ title: l.name, pic: mosaic(list, 'hero-art'), meta: [count(list.length, 'song'), list.length ? span(total(list)) : ''], pin: 'playlist:' + id, list, edit: reordering, head, ctx: l.name, tint: tintFor(list.find(s => s.cover)),
      empty: blank('No songs yet', 'Pick some from your library, or swipe right on any song and add it from its menu.', go('fill', 'plus', 'Add songs', '', `data-id="${id}"`)) });
  },
  smart(k) {
    if (!SMART[k]) return gone('Nothing here');
    const list = smart(k);
    return detail({ title: SMART[k][0], pic: mosaic(list, 'hero-art'), meta: [count(list.length, 'song')], pin: 'smart:' + k, list, ctx: SMART[k][0], tint: tintFor(list.find(s => s.cover)),
      empty: blank('Nothing here yet', k === 'fav' ? 'Tap the heart on songs you love.' : 'Play some music and this list fills itself.') });
  },
  mix(k) {
    const m = mixesNow().get(k), ids = mixIds(k);
    if (!m || !ids) return gone('This mix is not available today');
    const list = ids.map(i => songs.get(i));
    const about = { decade: `Songs from the ${m.name.replace(' mix', '')} in your library, mixed fresh each day.`, artist: `${m.name.replace(' mix', '')} and music that sits well beside it, mixed fresh each day.`, repeat: 'What you played most in the last 30 days.', lost: 'Songs you loved and have not played for two months.' }[m.kind];
    return detail({ title: m.name, pic: mixArt(m), meta: [about], list, ctx: m.name, tint: tintFor(m) });
  },
  settings() { return { title: 'Settings', body: settingsBody(), after: space }; },
  stats() { return { title: 'Your listening', body: `<div class="seg" role="radiogroup">${[['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['all', 'All time']].map(([k, n]) => `<button role="radio" aria-checked="${statRange === k}" data-act="range" data-r="${k}">${n}</button>`).join('')}</div><div id="stats" class="stats" aria-live="polite"></div>`, after: fillStats }; },
};
const gone = t => ({ title: '', body: blank(t, 'Go back to your library to keep listening.', `<a class="go" href="#library">Open library</a>`) });

function person(g, kind, k, label) {
  if (!g) return gone(`This ${label.toLowerCase()} is no longer in your library`);
  const albums = [...ix.albums.values()].filter(a => a.songs.some(s => (kind === 'artist' ? artistsOf(s) : composersOf(s)).some(n => plain(n) === k)))
    .sort((a, b) => (b.year || 0) - (a.year || 0));
  const top = g.songs.slice(0, 5);
  const extra = (albums.length ? heads('Albums') + shelf(albums.map(albumTile)) : '') + heads('All songs');
  const all = [...g.songs].sort((x, y) => order(x.title, y.title));
  return detail({ title: g.name, pic: img(g, 'hero-art round', true), meta: [label, count(g.songs.length, 'song')], pin: `${kind}:${k}`, list: all, radio: true, ctx: g.name, tint: tintFor(g),
    before: g.songs.some(s => s.plays) ? heads('Popular') + rows(top, { list: 'top', sub: s => s.album || 'Single' }) + extra : extra, sub: s => s.album || 'Single' });
}

function detail(o) {
  const meta = o.meta.filter(Boolean).join(', ');
  const acts = o.list.length && !o.edit ? `<div class="run">${go('run', 'play', 'Play')}${go('run', 'shuffle', 'Shuffle', 'alt', 'data-shuffle="1"')}${o.radio ? go('radiohere', 'radio', 'Radio', 'alt') : ''}</div>` : '';
  const hero = `<section class="hero" style="--glow:${hex(0.6, 0.14, o.tint.h, 0.5)}">${o.pic}<h2 class="display">${esc(o.title)}</h2>${o.by ? (o.byHref ? `<a class="by" href="${o.byHref}">${esc(o.by)}</a>` : `<span class="by">${esc(o.by)}</span>`) : ''}<p class="meta">${esc(meta)}</p>${acts}${o.list.length ? keeper(o.pin, o.list) : ''}</section>`;
  shown = {};
  const body = hero + (o.list.length ? (o.before || '') + rows(o.list, { numbers: o.numbers, edit: o.edit, sub: o.sub }) : o.empty || '');
  playCtx = o.ctx;
  return { title: o.title, head: o.head ?? btn('listmenu', 'more', 'More options'), body, hero: true, tint: o.tint };
}
let playCtx = '';

function install() {
  return isIOS && !installed ? `<div class="note"><b>Add Dhunn to your Home Screen first</b><p>In Safari tap Share, then Add to Home Screen, and open Dhunn from its icon. Music added in the browser stays in the browser.</p></div>` : '';
}
function welcome() {
  return `<section class="welcome"><h2 class="display">Your own music, with you everywhere.</h2><p>Choose music files from the Files app or iCloud Drive. Dhunn keeps its own copy, so every song plays without internet.</p>
    <div class="run">${go('add', 'plus', 'Add music')}${C.connected() ? '' : go('nav', 'cloud', 'Use online storage', 'alt', 'data-to="settings"')}</div>
    <p class="fine">Plays MP3, M4A, AAC, ALAC, FLAC, WAV and AIFF. Songs downloaded inside Spotify or Apple Music are locked to those apps.</p></section>`;
}

function contextOf(r) {
  const [t, k] = [r.slice(0, r.indexOf(':')), r.slice(r.indexOf(':') + 1)];
  const g = { album: ix.albums, artist: ix.artists, composer: ix.composers, decade: ix.decades, genre: ix.genres }[t]?.get(k);
  if (g) return { href: `#home/${t}/${enc(k)}`, name: g.name, pic: t === 'decade' ? mixArt({ kind: 'decade', label: `’${k.slice(2)}s`, cover: g.cover, name: g.name }) : img(g, t === 'artist' || t === 'composer' ? 'round' : '') };
  if (t === 'playlist' && lists.get(k)) { const l = lists.get(k); return { href: `#home/playlist/${k}`, name: l.name, pic: mosaic(listSongs(l)) }; }
  if (t === 'smart' && SMART[k]) return { href: `#home/smart/${k}`, name: SMART[k][0], pic: mosaic(smart(k)) };
  if (t === 'mix' && mixesNow().get(k)) { const m = mixesNow().get(k); return { href: `#home/mix/${enc(k)}`, name: m.name, pic: mixArt(m) }; }
  return null;
}
function remember() {
  const r = route(); if (!r.page || !['album', 'artist', 'composer', 'decade', 'genre', 'playlist', 'smart', 'mix'].includes(r.page)) return;
  const key = `${r.page}:${r.arg}`;
  recents = [key, ...recents.filter(x => x !== key)].slice(0, 12);
  store.setKv('recents', recents).catch(() => {});
}

function libraryBody(t) {
  if (!songs.size) return blank('Your library is empty', 'Songs you add show up here, sorted into albums, artists and playlists.', go('add', 'plus', 'Add music'));
  if (t === 'playlists') {
    const mine = [...lists.values()].sort((a, b) => (b.created || 0) - (a.created || 0));
    return `<div class="rows">${line('#', `<span class="art add">${icon('plus')}</span>`, 'New playlist', 'Give it a name, then add songs').replace('href="#"', 'href="#" data-act="newlist"')}` +
      Object.keys(SMART).filter(k => k !== 'recent').map(k => { const s = smart(k); return s.length ? line(link('smart', k), mosaic(s), SMART[k][0], count(s.length, 'song')) : ''; }).join('') +
      mine.map(l => { const s = listSongs(l); return line(link('playlist', l.id), mosaic(s), l.name, count(s.length, 'song')); }).join('') + '</div>' +
      `<button class="go alt slim" data-act="importlists">${icon('import')}<span>Import playlists from Spotify and other apps</span></button>`;
  }
  if (t === 'albums') {
    const by = { name: (a, b) => order(a.name, b.name), artist: (a, b) => order(a.artist, b.artist) || (a.year - b.year), year: (a, b) => (a.year || 9999) - (b.year || 9999) || order(a.name, b.name), added: (a, b) => b.added - a.added }[set.albumSort] || ((a, b) => order(a.name, b.name));
    const a = [...ix.albums.values()].filter(hasHere).sort(by);
    return a.length ? `<div class="grid">${a.map(albumTile).join('')}</div>` : blank('No albums yet', offlineOnly() ? 'Nothing kept on this device yet.' : 'None of your songs has an album name. Set one with Edit details.');
  }
  if (t === 'artists' || t === 'composers') {
    const g = [...(t === 'artists' ? ix.artists : ix.composers).values()].filter(hasHere).sort((a, b) => order(a.name, b.name));
    const page = t === 'artists' ? 'artist' : 'composer';
    return g.length ? `<div class="rows">${g.map(x => line(link(page, x.key), img(x, 'round'), x.name, count(x.songs.length, 'song'))).join('')}</div>` : blank('Nothing here', 'Nothing kept on this device yet.');
  }
  const by = {
    title: (a, b) => order(a.title, b.title), artist: (a, b) => order(artistOf(a), artistOf(b)) || order(a.album, b.album) || a.track - b.track,
    album: (a, b) => order(a.album, b.album) || (a.track || 0) - (b.track || 0), year: (a, b) => (a.year || 9999) - (b.year || 9999) || order(a.title, b.title),
    added: (a, b) => (b.added || 0) - (a.added || 0), plays: (a, b) => (b.plays || 0) - (a.plays || 0) || order(a.title, b.title),
  }[set.sort] || ((a, b) => order(a.title, b.title));
  const list = pool().sort(by);
  railFor(list);
  playCtx = 'Your library';
  return list.length ? rows(list, { sub: s => (s.album ? `${artistOf(s)}, ${s.album}` : artistOf(s)) }) : blank('Nothing on this device yet', 'Open an album or playlist and switch on Keep on this device.');
}

function searchBody() {
  if (!songs.size) return blank('Nothing to search yet', 'Add some music first.', go('add', 'plus', 'Add music'));
  const q = query.trim();
  if (!q) return browse();
  playCtx = `Search: ${q}`;
  const all = pool(), found = rank(q, all, fieldsOf);
  const albums = rank(q, [...ix.albums.values()].filter(hasHere), a => [[wordsOf(a.name), 3], [wordsOf(a.artist), 1.5]], 12);
  const artists = rank(q, [...ix.artists.values()].filter(hasHere), a => [[wordsOf(a.name), 3]], 12);
  const comps = rank(q, [...ix.composers.values()].filter(hasHere), a => [[wordsOf(a.name), 3]], 6);
  const pls = rank(q, [...lists.values()], l => [[wordsOf(l.name), 3]], 6);
  const seen = new Set(found.map(s => s.id));
  const inWords = q.length >= 3 ? rank(q, all.filter(s => s.lyrics && !seen.has(s.id)), lyricWords, 8) : [];
  let b = '';
  if (found.length) {
    const some = allResults ? found : found.slice(0, 8);
    b += heads('Songs') + rows(some, { sub: s => (s.album ? `${artistOf(s)}, ${s.album}` : artistOf(s)) });
    if (found.length > some.length) b += `<button class="text more-link" data-act="allresults">Show all ${count(found.length, 'song')}</button>`;
  }
  if (artists.length) b += heads('Artists') + shelf(artists.map(a => tile(link('artist', a.key), a, count(a.songs.length, 'song'), 'round')));
  if (albums.length) b += heads('Albums') + shelf(albums.map(albumTile));
  if (comps.length) b += heads('Composers') + `<div class="rows">${comps.map(c => line(link('composer', c.key), img(c, 'round'), c.name, count(c.songs.length, 'song'))).join('')}</div>`;
  if (pls.length) b += heads('Playlists') + `<div class="rows">${pls.map(l => line(link('playlist', l.id), mosaic(listSongs(l)), l.name, count(l.ids.length, 'song'))).join('')}</div>`;
  if (inWords.length) b += heads('In the lyrics') + rows(inWords, { list: 'lyr' });
  return b || blank('No match', `Nothing matches “${esc(q)}”. Spelling does not have to be exact: “pyar” finds “Pyaar”, and Latin letters find Hindi and Gujarati titles.`);
}
function browse() {
  let b = '';
  if (searches.length) b += heads('Recent searches') + `<div class="chips wrap">${searches.map(q => `<button class="chip" data-act="research" data-q="${esc(q)}">${esc(q)}</button>`).join('')}<button class="chip ghost" data-act="clearsearches">Clear</button></div>`;
  const decs = [...ix.decades.values()].filter(hasHere).sort((a, c) => a.key - c.key);
  if (decs.length) b += heads('Decades') + `<div class="decades">${decs.map(d => `<a class="dec" href="${link('decade', d.key)}" style="--c1:${hex(0.5, 0.12, tintFor(d).h)};--c2:${hex(0.25, 0.07, (tintFor(d).h + 38) % 360)}"><b>’${d.key.slice(2)}s</b><span>${count(d.songs.length, 'song')}</span></a>`).join('')}</div>`;
  const gs = [...ix.genres.values()].filter(hasHere).sort((a, c) => c.songs.length - a.songs.length).slice(0, 16);
  if (gs.length) b += heads('Genres') + `<div class="chips wrap">${gs.map(g => `<a class="chip" href="${link('genre', g.key)}">${esc(g.name)}</a>`).join('')}</div>`;
  const cs = [...ix.composers.values()].filter(hasHere).sort((a, c) => c.songs.length - a.songs.length).slice(0, 8);
  if (cs.length) b += heads('Composers') + `<div class="rows">${cs.map(c => line(link('composer', c.key), img(c, 'round'), c.name, count(c.songs.length, 'song'))).join('')}</div>`;
  return b || blank('Search your music', 'Type a song, artist, album or a line from the lyrics.');
}

/* ---------- settings and stats ---------- */
function settingsBody() {
  const sw = (act, on, title, text) => `<button class="switch" role="switch" aria-checked="${on}" data-act="${act}"><span class="tx"><b>${title}</b><span>${text}</span></span><i></i></button>`;
  const theme = (v, t) => `<button role="radio" aria-checked="${set.theme === v}" data-act="theme" data-t="${v}">${t}</button>`;
  return `
    <section class="group"><h2>Music on this device</h2><p id="space">${count(songs.size, 'song')}</p><div class="meter" hidden><i></i></div>
      <div class="menu"><button data-act="add">${icon('plus')}Add songs</button>${'webkitdirectory' in HTMLInputElement.prototype ? `<button data-act="adddir">${icon('import')}Add a whole folder</button>` : ''}</div></section>
    <section class="group"><h2>Online storage</h2>${C.connected()
      ? `<p>Connected to ${esc(C.where())}.</p><p id="cloudline">${esc(cloudText())}</p><div class="menu"><button data-act="syncnow">${icon('cloud')}Sync now</button><button data-act="freeup">${icon('save')}Remove downloads from this device…</button><button class="bad" data-act="unlink">${icon('x')}Disconnect this device…</button></div>`
      : `<p>Keep your whole collection in your own private storage, stream it on any of your devices, and choose what stays on each one.</p><div class="menu"><button data-act="cloud">${icon('cloud')}Connect online storage</button></div>`}</section>
    <section class="group"><h2>Playlists</h2><p>Bring playlists over from Spotify (its data download or an Exportify file) or from M3U files. Songs are matched with your library, and you get a list of the ones you don't have yet.</p><div class="menu"><button data-act="importlists">${icon('import')}Import playlists</button></div></section>
    <section class="group"><h2>Lyrics</h2><div class="menu">${sw('lyricsauto', set.lyricsAuto, 'Look up lyrics automatically', 'When a song without lyrics plays, its title and artist are sent to LRCLIB, a free lyrics database.')}</div></section>
    <section class="group"><h2>Appearance</h2><p class="fine">Background</p><div class="seg" role="radiogroup" aria-label="Background">${[['art', 'Artwork colour'], ['space', 'Space'], ['photo', 'Your photo']].map(([v, t]) => `<button role="radio" aria-checked="${set.backdrop === v}" data-act="backdrop" data-b="${v}">${t}</button>`).join('')}</div>
      ${set.backdrop === 'photo' && photo ? `<div class="menu"><button data-act="pickphoto">${icon('edit')}<span>Choose another photo</span></button></div>` : ''}
      ${set.backdrop === 'space' ? '' : `<p class="fine">Light or dark</p><div class="seg" role="radiogroup" aria-label="Light or dark">${theme('dark', 'Dark')}${theme('light', 'Light')}${theme('auto', 'Match phone')}</div>`}<p class="fine">Buttons and highlights follow the artwork of the song that is playing.</p></section>
    <section class="group"><h2>Backup</h2><p>A small file with your playlists, favourites, play counts, lyrics and edits. The music itself is not in it, so keep your original files too.</p><div class="menu"><button data-act="backup">${icon('share')}Save a backup</button><button data-act="restore">${icon('import')}Restore from a backup</button></div></section>
    <section class="group"><h2>Good to know</h2><p>Deleting Dhunn from the Home Screen deletes its copy of your music on this device. ${C.connected() ? 'Your online storage is not affected.' : 'Songs are never uploaded unless you connect online storage.'}</p>
      <p>Swipe a song right to play it next, left to add it to the queue, or hold it for more. Swipe the player or the bar at the bottom sideways to change song.</p>
      <div class="menu"><button class="bad" data-act="wipe">${icon('trash')}Delete everything on this device</button></div><p class="fine">Dhunn ${VERSION}</p></section>`;
}
async function space() {
  const e = await navigator.storage?.estimate?.().catch(() => null), el = $('#space'); if (!el) return;
  const on = [...songs.values()].filter(s => C.local.has(s.id)), used = on.reduce((n, s) => n + (s.size || 0), 0), free = e?.quota ? e.quota - e.usage : 0;
  el.textContent = `${C.connected() ? `${on.length.toLocaleString()} of ${count(songs.size, 'song')} on this device` : count(songs.size, 'song')}, using ${size(used)}.${free ? ` About ${size(free)} more fits.` : ''}`;
  if (e?.quota) { const m = $('.meter'); m.hidden = false; m.firstChild.style.width = Math.min(100, 100 * e.usage / e.quota) + '%'; }
}

const RANGES = { week: 7, month: 30, year: 365, all: 1e5 };
async function pulse() {
  const log = await store.all('log').catch(() => []), since = Date.now() - 30 * DAY;
  const secs = log.reduce((n, e) => n + (e.t >= since ? e.s : 0), 0), el = $('#pulse');
  if (el && secs > 60) el.textContent = `${span(secs)} listened in the last 30 days`;
}
async function fillStats() {
  const box = $('#stats'); if (!box) return;
  const log = await store.all('log').catch(() => []), since = Date.now() - RANGES[statRange] * DAY;
  const es = log.filter(e => e.t >= since && songs.has(e.id));
  if (!es.length) { box.innerHTML = blank('Nothing yet', 'Play some music. Every song you listen to for more than a few seconds is counted here, on this device.'); return; }
  const secs = es.reduce((n, e) => n + e.s, 0), bySong = new Map(), byArtist = new Map(), byDecade = new Map(), hours = new Array(24).fill(0), days = new Set();
  for (const e of es) {
    const s = songs.get(e.id), d = new Date(e.t);
    bySong.set(e.id, (bySong.get(e.id) || 0) + e.s);
    for (const a of artistsOf(s)) byArtist.set(a, (byArtist.get(a) || 0) + e.s);
    const dec = decadeOf(s.year); if (dec) byDecade.set(dec, (byDecade.get(dec) || 0) + e.s);
    hours[d.getHours()] += e.s; days.add(d.toDateString());
  }
  let streak = 0; for (let d = new Date(); days.has(d.toDateString()); d = new Date(d - DAY)) streak++;
  const bars = (pairs, fmt) => { const m = Math.max(...pairs.map(p => p[1])); return `<div class="hbars">${pairs.map(([n, v]) => `<div class="hbar"><span class="nm">${esc(n)}</span><span class="tr"><i style="width:${Math.max(2, 100 * v / m)}%"></i></span><span class="vl">${fmt(v)}</span></div>`).join('')}</div>`; };
  const topSongs = [...bySong].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => songs.get(id));
  const hm = Math.max(...hours);
  const label = { week: 'in the last 7 days', month: 'in the last 30 days', year: 'in the last 12 months', all: 'since you started' }[statRange];
  box.innerHTML = `<p class="hero-num"><b>${span(secs)}</b><span>${label}</span></p>
    <div class="facts"><p><b>${bySong.size.toLocaleString()}</b><span>different songs</span></p><p><b>${days.size}</b><span>${days.size === 1 ? 'day' : 'days'} with music</span></p><p><b>${streak}</b><span>${streak === 1 ? 'day' : 'days'} in a row</span></p></div>
    ${heads('Top artists')}${bars([...byArtist].sort((a, b) => b[1] - a[1]).slice(0, 6), span)}
    ${heads('Top songs')}${rows(topSongs, { list: 'stat', sub: s => `${artistOf(s)}, ${span(bySong.get(s.id))}` })}
    ${heads('Time of day')}<div class="hours" role="img" aria-label="${esc(hours.map((v, h) => `${h}:00 ${span(v)}`).join(', '))}">${hours.map((v, h) => `<button class="hr" data-act="hour" data-h="${h}" data-v="${v}" style="--v:${hm ? v / hm : 0}" aria-label="${h}:00 to ${h + 1}:00, ${span(v)}"><i></i></button>`).join('')}</div>
    <div class="axis"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div><p class="fine" id="hourline">Tap a bar to see the time.</p>
    ${byDecade.size ? heads('Decades') + bars([...byDecade].sort((a, b) => a[0] - b[0]).map(([d, v]) => [`${d}s`, v]), span) : ''}`;
}

/* ---------- rendering ---------- */
const scrolls = {}; let here = '';
function render(keep = true) {
  const r = route(), key = location.hash || '#home', v = $('#view');
  if (here !== key) { scrolls[here] = v.scrollTop; picked = null; reordering = false; allResults = false; }
  shown = {}; virt = null; railFor(null); playCtx = '';
  const fn = r.page ? screens[r.page] : screens[r.tab];
  const s = (fn || screens.home)(r.arg);
  $('#bar').innerHTML = picked ? selectBar() : `<div class="bar-row">${r.page ? btn('back', 'back', 'Back') : ''}<h1 class="${s.brand ? 'brand' : ''}${r.page ? ' small' : ''}${s.hero ? ' late' : ''}">${esc(s.title)}</h1><div class="acts">${s.head || ''}</div></div>${s.sub || ''}`;
  v.innerHTML = s.body; v.dataset.page = r.page || r.tab;
  // A page about an album, artist or playlist takes its accent from that artwork.
  const local = s.tint ? palette(s.tint, isDark()) : null;
  for (const k of ['accent', 'on', 'glow', 'deep']) local ? v.style.setProperty('--' + k, local[k]) : v.style.removeProperty('--' + k);
  fitTop();
  v.scrollTop = here !== key ? scrolls[key] || 0 : keep ? v.scrollTop : 0;
  here = key;
  paintVirtual(true); onScroll();
  $('#tabs').innerHTML = [['home', 'home', 'Home'], ['search', 'search', 'Search'], ['library', 'library', 'Library']]
    .map(([t, ic, n]) => `<a href="#${t}" data-tab="${t}" ${r.tab === t ? 'aria-current="page"' : ''}>${icon(ic)}<span>${n}</span></a>`).join('');
  s.after?.();
}
function fitTop() {
  const h = $('#bar').getBoundingClientRect().height;
  document.documentElement.style.setProperty('--top', h + 'px');
}
function onScroll() {
  const v = $('#view'), bar = $('#bar');
  bar.classList.toggle('solid', v.scrollTop > 2);
  const t = $('#view .hero .display'), h1 = $('#bar h1.late');
  if (t && h1) h1.classList.toggle('show', t.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom);
  paintVirtual();
}
const selectBar = () => `<div class="bar-row">${btn('unselect', 'x', 'Stop selecting')}<h1 class="small">${picked.size ? count(picked.size, 'song') : 'Choose songs'}</h1><div class="acts"><button class="text" data-act="seladd">Add to</button><button class="text" data-act="seledit">Edit</button>${btn('seldel', 'trash', 'Delete selected songs', '', 'bad')}</div></div>`;

// A–Z index beside the song list.
let marks = null;
function railFor(list) {
  const r = $('#rail');
  if (!list || list.length < 60 || !['title', 'artist'].includes(set.sort)) { r.hidden = true; marks = null; return; }
  marks = new Map();
  list.forEach((s, i) => { const L = initial(set.sort === 'artist' ? artistOf(s) : s.title); if (!marks.has(L)) marks.set(L, i); });
  r.innerHTML = [...marks.keys()].map(L => `<b>${L}</b>`).join('');
  r.hidden = false;
}
function railTo(y) {
  const r = $('#rail'), items = [...r.children]; if (!items.length) return;
  let best = items[0];
  for (const it of items) if (it.getBoundingClientRect().top <= y) best = it;
  const el = $('#view .rows.virtual'), i = marks.get(best.textContent);
  if (el && i != null) $('#view').scrollTop = el.offsetTop + i * ROW - 4;
  const bub = $('#bubble'); bub.textContent = best.textContent; bub.hidden = false;
  clearTimeout(railTo.t); railTo.t = setTimeout(() => { bub.hidden = true; }, 700);
}

/* ---------- mini player ---------- */
function mini() {
  const s = P.current(), m = $('#mini');
  document.body.classList.toggle('has-mini', !!s);
  m.hidden = !s; if (!s) return;
  m.innerHTML = `<div class="mini-in"><button class="hit" data-act="open" aria-label="Open player: ${esc(s.title)}">${img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></button>${btn('toggle', P.isPlaying() ? 'pause' : 'play', P.isPlaying() ? 'Pause' : 'Play')}${btn('skip', 'next', 'Next song')}</div><i class="prog"></i>`;
}
function mark() {
  const id = P.current()?.id;
  document.querySelectorAll('#view .row[data-id]').forEach(r => {
    const on = r.dataset.id === id; if (r.classList.contains('now') === on) return;
    r.classList.toggle('now', on); const pic = r.querySelector('.pic');
    if (pic) { pic.querySelector('.eq')?.remove(); if (on) pic.insertAdjacentHTML('beforeend', eq); }
  });
}

/* ---------- full player ---------- */
const P_ = () => $('#player');
function full(slide = 0) {
  const s = P.current(), d = P_(); if (!s) { if (d.open) d.close(); return; }
  const ctx = P.q.ctx;
  d.innerHTML = `<div class="fill"></div>
    <div class="top" data-drag>${btn('close', 'down', 'Close player')}<a class="from" ${ctx?.href ? `href="${esc(ctx.href)}" data-act="close"` : ''}>${ctx?.name ? `<span>Playing from</span><b>${esc(ctx.name)}</b>` : ''}</a>${btn('playermenu', 'more', 'More options')}</div>
    <div class="stage" data-panel="${panel}">${stage(s)}</div>
    <div class="meta"><div class="tx"><b>${esc(s.title)}</b><a href="#home/artist/${enc(plain(artistsOf(s)[0]))}" data-act="close">${esc(artistOf(s))}</a></div>${btn('fav', 'heart', s.fav ? 'Remove from favourites' : 'Add to favourites', `data-id="${s.id}" aria-pressed="${!!s.fav}"`)}</div>
    <div class="wave" role="slider" tabindex="0" aria-label="Position in song" aria-valuemin="0"><canvas></canvas><span class="a"></span><span class="b"></span></div>
    <div class="keys">${btn('shuffle', 'shuffle', 'Smart shuffle', `aria-pressed="${P.q.shuffle}"`)}${btn('prev', 'prev', 'Previous song')}${btn('toggle', P.isPlaying() ? 'pause' : 'play', P.isPlaying() ? 'Pause' : 'Play', '', 'big')}${btn('skip', 'next', 'Next song')}<button class="ic" data-act="repeat" aria-label="Repeat: ${{ off: 'off', all: 'all songs', one: 'this song' }[P.q.repeat]}" aria-pressed="${P.q.repeat !== 'off'}">${icon('repeat')}${P.q.repeat === 'one' ? '<em>1</em>' : ''}</button></div>
    <div class="foot">${[['lyrics', 'words', 'Lyrics'], ['queue', 'queue', 'Up next']].map(([p, ic, t]) => `<button data-act="panel" data-p="${p}" aria-pressed="${panel === p}">${icon(ic)}<span>${t}</span></button>`).join('')}<button data-act="sleep" aria-pressed="${!!(P.sleep.at || P.sleep.end)}">${icon('moon')}<span>${sleepText()}</span></button>${P.outputs ? btn('output', 'airplay', 'Play on another device') : ''}</div>`;
  Wave.mount(d.querySelector('.wave'), s);
  if (slide && !calm.matches) d.querySelector('.cover')?.animate([{ transform: `translateX(${slide * 40}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
  tick();
}
const sleepText = () => (P.sleep.end ? 'End of song' : P.sleep.at ? `${Math.max(1, Math.ceil((P.sleep.at - Date.now()) / 60000))} min` : 'Sleep');
let lines = null, lineAt = -1, touched = 0;
function stage(s) {
  lines = null; lineAt = -1;
  if (panel === 'lyrics') {
    if (!s.lyrics) return `<div class="blank in-player"><h2>No lyrics yet</h2><p>${navigator.onLine ? 'Dhunn can look them up in LRCLIB, a free lyrics database. Only the title and artist are sent.' : 'Connect to the internet to look them up, or paste them in.'}</p><div class="run">${navigator.onLine ? go('findlyrics', 'search', 'Find lyrics', '', `data-id="${s.id}"`) : ''}${go('edit', 'edit', 'Paste lyrics', 'alt', `data-id="${s.id}"`)}</div></div>`;
    lines = parseLrc(s.lyrics);
    const body = lines ? lines.map((l, i) => `<button data-act="line" data-i="${i}">${esc(l.line) || '<span class="gap">·</span>'}</button>`).join('') : s.lyrics.split(/\r?\n/).map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('');
    return `<div class="words${lines ? ' synced' : ''}">${body}${s.lyricsSrc === 'lrclib' ? '<p class="credit">Lyrics from LRCLIB</p>' : ''}</div>`;
  }
  if (panel === 'queue') {
    const up = P.q.ids.slice(P.q.i + 1, P.q.i + 101), more = P.q.ids.length - P.q.i - 1 - up.length;
    if (!up.length) return `<div class="blank in-player"><h2>Nothing after this song</h2><p>Swipe a song right to play it next, or start a radio from this one.</p><div class="run">${go('radiofrom', 'radio', 'Start radio', '', `data-id="${s.id}"`)}</div></div>`;
    return `<div class="qhead"><span>Up next</span><button class="text" data-act="savequeue">Save as playlist</button><button class="text" data-act="clearqueue">Clear</button></div><div class="rows" data-list="queue">${up.map((id, k) => {
      const x = songs.get(id);
      return `<div class="row" data-id="${id}"><div class="fg"><button class="hit" data-act="jump" data-i="${P.q.i + 1 + k}"><span class="pic">${img(x)}</span><span class="tx"><b>${esc(x.title)}</b><span>${esc(artistOf(x))}</span></span></button>${btn('dequeue', 'x', 'Remove ' + x.title, `data-i="${P.q.i + 1 + k}"`)}<span class="grip" data-grip>${icon('grip')}</span></div></div>`;
    }).join('')}</div>${more > 0 ? `<p class="fine center">and ${count(more, 'more song')}</p>` : ''}`;
  }
  return `<img class="cover" src="${art(s, true)}" alt="" draggable="false" data-drag>`;
}
function tick() {
  const d = P.duration(), t = P.position(), bar = $('#mini .prog');
  if (bar) bar.style.transform = `scaleX(${d ? t / d : 0})`;
  if (!P_().open) return;
  Wave.time(t, d);
  if (lines) {
    let i = -1; while (i + 1 < lines.length && lines[i + 1].t <= t + 0.25) i++;
    if (i !== lineAt) {
      const el = P_().querySelector('.words')?.children; if (!el) return;
      el[lineAt]?.classList.remove('on'); el[i]?.classList.add('on'); lineAt = i;
      const box = P_().querySelector('.stage'), e = el[i];
      if (e && Date.now() - touched > 3000) box.scrollTo({ top: e.offsetTop - box.clientHeight * 0.38, behavior: calm.matches ? 'auto' : 'smooth' });
    }
  }
}
function state() {
  mini(); drive();
  const on = P.isPlaying(); document.body.classList.toggle('playing', on);
  if (P_().open) {
    const b = P_().querySelector('.keys .big'); if (b) { b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    const z = P_().querySelector('[data-act=sleep]'); if (z) { z.innerHTML = icon('moon') + `<span>${sleepText()}</span>`; z.setAttribute('aria-pressed', !!(P.sleep.at || P.sleep.end)); }
  }
  tick();
}

// The seek bar shows the song's real loudness over time.
const Wave = {
  el: null, vals: null, fit: null, grow: 1, held: false, at: 0, t: 0, d: 0, n: 0, col: {},
  mount(el, s) {
    this.el = el; this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.id = s.id; this.held = false;
    this.vals = W.decode(s.peaks); this.grow = 1;
    const at = e => { const r = this.cv.getBoundingClientRect(); this.at = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
    el.onpointerdown = e => { if (!this.d) return; el.setPointerCapture(e.pointerId); this.held = true; at(e); this.label(this.at * this.d); this.draw(); };
    el.onpointermove = e => { if (!this.held) return; at(e); this.label(this.at * this.d); this.draw(); };
    el.onpointerup = () => { if (!this.held) return; this.held = false; P.seek(this.at * this.d); this.draw(); };
    el.onpointercancel = () => { this.held = false; this.draw(); };
    el.onkeydown = e => { const k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -30, PageUp: 30 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); P.seek(this.t + k); } };
    this.recolor(); this.size();
  },
  recolor() { const cs = getComputedStyle(document.documentElement); this.col = { on: cs.getPropertyValue('--accent').trim(), off: cs.getPropertyValue('--text').trim() }; this.draw(); },
  size() {
    if (!this.cv?.isConnected) return;
    const r = this.cv.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1);
    this.w = r.width; this.h = r.height; this.cv.width = r.width * k; this.cv.height = r.height * k; this.g.setTransform(k, 0, 0, k, 0, 0);
    this.n = Math.max(24, Math.floor(r.width / 5)); this.fit = this.vals ? W.fitTo(this.vals, this.n) : null; this.draw();
  },
  peaks(p) {
    this.vals = W.decode(p); this.fit = this.vals ? W.fitTo(this.vals, this.n) : null;
    if (calm.matches) return this.draw();
    const t0 = performance.now(), step = now => { this.grow = Math.min(1, (now - t0) / 600); this.draw(); if (this.grow < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  },
  time(t, d) { this.t = t; this.d = d; if (!this.held) this.label(t); this.draw(); },
  label(t) {
    if (!this.el) return;
    this.el.querySelector('.a').textContent = clock(t); this.el.querySelector('.b').textContent = this.d ? '-' + clock(this.d - t) : '';
    this.el.setAttribute('aria-valuemax', Math.round(this.d)); this.el.setAttribute('aria-valuenow', Math.round(t)); this.el.setAttribute('aria-valuetext', `${clock(t)} of ${clock(this.d)}`);
  },
  draw() {
    const { g, w, h, n } = this; if (!g || !w || !this.cv.isConnected) return;
    const p = this.held ? this.at : this.d ? Math.min(1, this.t / this.d) : 0, gap = w / n, bw = Math.min(3, gap * 0.55), mid = h / 2;
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const x = i * gap + gap / 2, v = this.fit ? 0.08 + 0.92 * this.fit[i] * this.grow : 0.08;
      const near = this.held ? Math.max(0, 1 - Math.abs(x / w - this.at) * w / (gap * 7)) : 0;
      const bh = Math.max(bw, Math.min(h, v * (h - 4) * (1 + 0.35 * near)));
      g.globalAlpha = x / w <= p ? 1 : 0.26; g.fillStyle = x / w <= p ? this.col.on : this.col.off;
      g.beginPath(); g.roundRect ? g.roundRect(x - bw / 2, mid - bh / 2, bw, bh, bw / 2) : g.rect(x - bw / 2, mid - bh / 2, bw, bh); g.fill();
    }
    g.globalAlpha = 1;
  },
};
addEventListener('resize', () => { Wave.size(); fitTop(); paintVirtual(true); });

const measuring = new Set();
async function measure(s) {
  if (!s || s.peaks || measuring.has(s.id) || job || !C.local.has(s.id)) return;
  measuring.add(s.id);
  try {
    const p = await W.measure(await store.get('files', s.id));
    if (!p || !songs.has(s.id)) return;
    s.peaks = p; s.pk = Date.now(); await store.write({ songs: [s] }); C.soon();
    if (P.current()?.id === s.id && P_().open) Wave.peaks(p);
  } catch (e) { console.warn('Could not measure the waveform', e); }
  finally { measuring.delete(s.id); }
}
async function autoLyrics(s) {
  if (!set.lyricsAuto || !s || s.lyrics || !navigator.onLine || (s.noLyrics || 0) > Date.now() - 30 * DAY) return;
  try { await findLyrics(s, true); } catch { /* try again another day */ }
}
async function findLyrics(s, quiet) {
  const r = await Lyr.find(s);
  if (!r || r.instrumental) {
    s.noLyrics = Date.now(); await store.write({ songs: [s] });
    if (!quiet) toast(r?.instrumental ? 'LRCLIB lists this song as instrumental' : 'No lyrics found for this song');
    return false;
  }
  s.lyrics = r.text; s.lyricsSrc = 'lrclib'; await saveSong(s);
  if (P.current()?.id === s.id && P_().open && panel === 'lyrics') full();
  if (!quiet) toast(r.synced ? 'Lyrics found, in time with the music' : 'Lyrics found');
  return true;
}

function openPlayer() {
  const d = P_(); panel = 'cover'; full(); d.showModal(); Wave.size();
  if (calm.matches) return;
  const from = $('#mini .art')?.getBoundingClientRect(), cover = d.querySelector('.cover'), to = cover?.getBoundingClientRect();
  d.querySelector('.fill').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
  for (const el of d.querySelectorAll('.top, .meta, .wave, .keys, .foot')) el.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  if (from && to?.width) cover.animate([{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`, borderRadius: '30%' }, { transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.2,.85,.25,1)' });
}
function closePlayer() {
  const d = P_(); if (!d.open) return;
  if (calm.matches) return d.close();
  const a = d.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8%)' }], { duration: 220, easing: 'ease-in' });
  a.onfinish = () => d.close();
}

// Drive mode: big buttons, screen stays on.
let wake = null;
function drive(open) {
  const d = $('#drive');
  if (open) { d.showModal(); navigator.wakeLock?.request('screen').then(w => { wake = w; }).catch(() => {}); }
  if (!d.open) return;
  const s = P.current();
  d.innerHTML = `<div class="dtop"><button class="text" data-act="nodrive">Done</button></div><div class="dtx"><b>${esc(s?.title || 'Nothing playing')}</b><span>${esc(s ? artistOf(s) : '')}</span></div><div class="dkeys">${btn('prev', 'prev', 'Previous song')}${btn('toggle', P.isPlaying() ? 'pause' : 'play', P.isPlaying() ? 'Pause' : 'Play')}${btn('skip', 'next', 'Next song')}</div>`;
}

/* ---------- sheets and messages ---------- */
let sheetDone = null;
function sheet(html, done) {
  const d = $('#sheet'); sheetDone = done || null;
  d.innerHTML = `<div class="grab" data-grab></div><div class="in">${html}</div>`;
  if (!d.open) { d.showModal(); if (!calm.matches) d.animate([{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  d.scrollTop = 0;
}
const closeSheet = () => $('#sheet').close();
const item = (act, ic, t, data = '', c = '') => `<button class="${c}" data-act="${act}" ${data}>${ic ? icon(ic) : ''}<span>${t}</span></button>`;
const ask = (title, text, yes, fn) => sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="menu"><button class="bad" data-act="yes"><span>${yes}</span></button><button data-act="no"><span>Keep</span></button></div>`, fn);
let toastT = 0;
function toast(t, act, label) {
  const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>${act ? `<button data-act="${act}">${label}</button>` : ''}`;
  try { if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); } catch { e.classList.add('show'); }
  clearTimeout(toastT); toastT = setTimeout(hideToast, act ? 12000 : 3200);
}
const hideToast = () => { const e = $('#toast'); try { e.hidePopover(); } catch { /* older browsers */ } e.classList.remove('show'); };

/* ---------- adding and removing music ---------- */
const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', m4b: 'audio/mp4', mp4: 'audio/mp4', alac: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', wav: 'audio/wav', aif: 'audio/aiff', aiff: 'audio/aiff', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg' };
const extOf = n => (/\.([^.]+)$/.exec(n)?.[1] || '').toLowerCase();
const stem = n => plain((n || '').replace(/\.[^.]+$/, ''));
let mute = 0; const probe = new Audio(); probe.preload = 'metadata'; probe.muted = true;
function lengthOf(blob) { // seconds, 0 when unknown, -1 when this device cannot play it
  if (mute > 2) return Promise.resolve(0);
  return new Promise(ok => {
    const url = URL.createObjectURL(blob);
    const end = v => { clearTimeout(t); probe.onloadedmetadata = probe.onerror = null; probe.removeAttribute('src'); probe.load(); URL.revokeObjectURL(url); ok(v); };
    const t = setTimeout(() => { mute++; end(0); }, 4000);
    probe.onloadedmetadata = () => { mute = 0; end(Number.isFinite(probe.duration) ? probe.duration : 0); };
    probe.onerror = () => end(-1);
    probe.src = url; probe.load();
  });
}
function strip() {
  const el = $('#job'), st = C.status, t = { up: 'Uploading', down: 'Downloading' }[st.phase];
  const show = job ? [job.n, job.of, `Adding ${job.n} of ${job.of}. Keep Dhunn open.`, 'stopjob', 'Stop'] : t ? [st.n, st.of, `${t} ${Math.min(st.n + 1, st.of)} of ${st.of}. Keep Dhunn open.`, 'pausecloud', 'Pause'] : null;
  el.hidden = !show;
  if (show) el.innerHTML = `<i style="transform:scaleX(${show[0] / show[1]})"></i><span>${show[2]}</span><button class="text" data-act="${show[3]}">${show[4]}</button>`;
  const l = $('#cloudline'); if (l) l.textContent = cloudText();
}
const cloudText = () => {
  const s = C.status, up = [...songs.values()].filter(x => !x.cloud).length;
  return s.phase ? { sync: 'Syncing…', up: `Uploading ${s.n + 1} of ${s.of}`, down: `Downloading ${s.n + 1} of ${s.of}` }[s.phase]
    : s.error || (C.isPaused() ? 'Paused. Tap Sync now to carry on.' : up ? `${count(up, 'song')} still to upload.` : s.at ? `Everything is stored online. Last synced at ${new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'Not synced yet.');
};
async function addFiles(files) {
  files = [...files];
  if (job || !files.length) return;
  const tracks = files.filter(f => TYPES[extOf(f.name)]), lrcs = files.filter(f => extOf(f.name) === 'lrc');
  if (!tracks.length && !lrcs.length) return toast('No music files in that selection');
  navigator.storage?.persist?.().catch(() => {});
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
  job = { n: 0, of: tracks.length, stop: false }; mute = 0;
  const known = new Set([...songs.values()].map(s => `${s.size}|${s.title}|${s.artist}|${s.album}`));
  const bad = []; let added = 0, same = 0, words = 0, full = false, drawn = Date.now();
  for (const f of tracks) {
    if (job.stop) break;
    job.n++; strip();
    try {
      const buf = new Uint8Array(await f.arrayBuffer()), t = readTags(buf, f.name);
      if (t.drm) { bad.push([f.name, 'Locked by the store it came from']); continue; }
      const key = `${f.size}|${t.title}|${t.artist}|${t.album}`;
      if (known.has(key)) { same++; continue; }
      const blob = new Blob([buf], { type: TYPES[extOf(f.name)] }), dur = await lengthOf(blob);
      if (dur < 0) { bad.push([f.name, 'This device cannot play the format']); continue; }
      const cover = t.picture ? await makeCover(t.picture) : '';
      const { picture, drm, ...tags } = t;
      const s = { ...tags, id: uid(), cover, dur, size: f.size, file: f.name, added: Date.now(), mod: Date.now(), plays: 0, last: 0, fav: 0, cloud: 0 };
      C.pins.add('s:' + s.id);
      await store.write({ songs: [s], files: [[blob, s.id]] });
      songs.set(s.id, s); C.local.add(s.id); known.add(key); added++;
      if (Date.now() - drawn > 4000 && !picked && document.activeElement?.id !== 'q') { index(); render(); drawn = Date.now(); }
    } catch (e) {
      if (e?.name === 'QuotaExceededError') { full = true; break; }
      console.warn(e); bad.push([f.name, 'The file could not be read']);
    }
  }
  for (const f of lrcs) {
    const hit = [...songs.values()].filter(s => stem(s.file) === stem(f.name));
    if (!hit.length) { bad.push([f.name, 'No song has the same file name']); continue; }
    const t = await f.text(); hit.forEach(s => { s.lyrics = t; s.lyricsSrc = 'file'; }); await saveSong(...hit).catch(() => {}); words += hit.length;
  }
  job = null; strip(); lock?.release?.().catch(() => {}); await C.savePins(); C.soon(300);
  index(); render(); mini();
  const said = [added && count(added, 'song') + ' added', words && 'lyrics added to ' + count(words, 'song'), same && `${same} already in your library`].filter(Boolean).join(', ') || 'Nothing was added';
  const head = said[0].toUpperCase() + said.slice(1);
  if (full || bad.length) sheet(`<h2>${esc(head)}</h2>${full ? '<p>This device has no more room for Dhunn. Free up some storage, then add the rest. Songs already added are skipped.</p>' : ''}${bad.length ? `<p>${count(bad.length, 'file')} left out:</p><ul class="bad-list">${bad.slice(0, 200).map(([n, w]) => `<li><b>${esc(n)}</b>${esc(w)}</li>`).join('')}</ul>` : ''}<div class="menu"><button data-act="no"><span>Done</span></button></div>`);
  else toast(head);
}
async function remove(ids, quiet) {
  if (!quiet) await C.bury(ids);
  const g = new Set(ids), hit = [...lists.values()].filter(l => l.ids.some(i => g.has(i)));
  hit.forEach(l => { l.ids = l.ids.filter(i => !g.has(i)); if (!quiet) l.mod = Date.now(); });
  ids.forEach(i => { songs.delete(i); C.local.delete(i); C.pins.delete('s:' + i); });
  const used = new Set([...songs.values()].map(s => s.cover)), spare = [...covers.keys()].filter(c => !used.has(c));
  await store.write({ playlists: hit }, { songs: ids, files: ids, covers: spare });
  spare.forEach(c => covers.delete(c));
  await C.savePins(); if (!quiet) await C.discard(ids, spare);
  P.forget(g); index(); render(); mini();
  if (!quiet) { toast(count(ids.length, 'song') + ' deleted'); C.soon(); }
}

/* ---------- playlists ---------- */
const nameForm = (title, value, yes) => `<h2>${title}</h2><form data-form="name"><input name="n" value="${esc(value)}" placeholder="Playlist name" maxlength="80" required autocomplete="off"><button class="go">${yes}</button></form>`;
async function makeList(name, ids = []) { const l = { id: uid(), name, ids: [...new Set(ids)], created: Date.now() }; lists.set(l.id, l); await saveList(l); return l; }
let pending = [];
function chooseList(ids) {
  pending = ids;
  const mine = [...lists.values()].sort((a, b) => (b.created || 0) - (a.created || 0));
  sheet(`<h2>Add ${ids.length === 1 ? '“' + esc(songs.get(ids[0]).title) + '”' : count(ids.length, 'song')} to</h2><div class="menu">${item('newwith', 'plus', 'New playlist…')}${mine.map(l => item('intolist', '', esc(l.name), `data-id="${l.id}"`)).join('')}</div>`);
}
async function into(l, ids) {
  const fresh = ids.filter(i => !l.ids.includes(i)); l.ids.push(...fresh); await saveList(l);
  picked = null; render(); toast(fresh.length ? `${count(fresh.length, 'song')} added to ${l.name}` : `Already in ${l.name}`);
}
let chosen = new Set(), fillFor = null;
function filler(l) {
  fillFor = l; chosen = new Set();
  sheet(`<div class="stick"><label class="find">${icon('search')}<input id="fq" type="search" placeholder="Search songs" autocomplete="off" aria-label="Search songs to add"></label><button class="text" data-act="filldone">Add</button></div><div id="fl"></div>`);
  fillRows('');
}
function fillRows(text) {
  const cands = [...songs.values()].filter(s => !fillFor.ids.includes(s.id));
  const a = text.trim() ? rank(text, cands, fieldsOf) : cands.sort((x, y) => order(x.title, y.title));
  $('#fl').innerHTML = a.length ? `<div class="rows">${a.slice(0, 300).map(s => `<div class="row${chosen.has(s.id) ? ' sel' : ''}"><div class="fg"><button class="hit" data-act="fillpick" data-id="${s.id}" aria-pressed="${chosen.has(s.id)}"><span class="pic">${img(s)}</span><span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></button><span class="tick">${icon('check')}</span></div></div>`).join('')}</div>${a.length > 300 ? '<p class="fine center">Search to see more</p>' : ''}` : '<p>No songs left to add.</p>';
}
async function importLists(files) {
  const found = [], bad = [];
  for (const f of files) { try { found.push(...parsePlaylist(f.name, await f.text())); } catch (e) { bad.push(`${f.name}: ${e.message}`); } }
  const all = [...songs.values()], made = [], missing = [];
  for (const p of found) {
    const { ids, missing: miss } = matchTracks(p.tracks, all);
    if (miss.length) missing.push(`${p.name}`, ...miss.map(m => '  ' + m), '');
    if (!ids.length) { made.push([p.name, 0, p.tracks.length]); continue; }
    const taken = new Set([...lists.values()].map(l => l.name));
    const name = taken.has(p.name) ? `${p.name} (imported)` : p.name;
    await makeList(name, ids); made.push([name, ids.length, p.tracks.length]);
  }
  render();
  lastMissing = missing.join('\n').trim();
  sheet(`<h2>${made.length ? `${count(made.filter(m => m[1]).length, 'playlist')} imported` : 'Nothing imported'}</h2>
    ${made.length ? `<ul class="bad-list">${made.map(([n, a, b]) => `<li><b>${esc(n)}</b>${a ? `${a} of ${b} songs found in your library` : `None of its ${b} songs are in your library yet`}</li>`).join('')}</ul>` : ''}
    ${bad.length ? `<p>${esc(bad.join('. '))}</p>` : ''}${!found.length && !bad.length ? '<p>No playlists were found in that file.</p>' : ''}
    <div class="menu">${lastMissing ? item('copymissing', 'share', 'Copy the list of missing songs') : ''}<button data-act="no"><span>Done</span></button></div>`);
}
let lastMissing = '';

/* ---------- editing ---------- */
let editing = null, newArt = null, bulk = null;
function editSheet(s) {
  editing = s; bulk = null; newArt = null;
  const f = (k, t, x = '') => `<label>${t}<input name="${k}" value="${esc(s[k] || '')}" autocomplete="off" ${x}></label>`;
  sheet(`<h2>Edit details</h2><form data-form="edit"><button type="button" class="swap" data-act="pickart">${img(s, '', true)}<span>Change cover</span></button>
    ${f('title', 'Title', 'required')}${f('artist', 'Artist')}${f('album', 'Album')}${f('albumArtist', 'Album artist')}${f('composer', 'Composer or music director')}${f('genre', 'Genre')}
    <div class="two">${f('track', 'Track', 'inputmode="numeric"')}${f('year', 'Year', 'inputmode="numeric"')}</div>
    <label>Lyrics<textarea name="lyrics" rows="6" placeholder="Paste plain lyrics, or synced lyrics with [mm:ss] times">${esc(s.lyrics)}</textarea></label>
    <button class="go">Save</button><p class="fine">${esc(s.file)}, ${size(s.size)}</p></form>`);
}
function bulkSheet(ids) {
  bulk = ids; editing = null; newArt = null;
  const ss = ids.map(i => songs.get(i)), same = k => { const v = new Set(ss.map(s => s[k] || '')); return v.size === 1 ? [...v][0] : null; };
  const f = (k, t, x = '') => { const v = same(k); return `<label>${t}<input name="${k}" value="${esc(v ?? '')}" placeholder="${v === null ? 'Several. Leave empty to keep them' : ''}" autocomplete="off" ${x}></label>`; };
  sheet(`<h2>Edit ${count(ids.length, 'song')}</h2><form data-form="bulk"><button type="button" class="swap" data-act="pickart">${mosaic(ss)}<span>Change cover for all</span></button>
    ${f('artist', 'Artist')}${f('album', 'Album')}${f('albumArtist', 'Album artist')}${f('composer', 'Composer or music director')}${f('genre', 'Genre')}${f('year', 'Year', 'inputmode="numeric"')}
    <button class="go">Save all</button></form>`);
}

/* ---------- backup ---------- */
async function handOver(file) {
  if (isIOS && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const KEEP = ['title', 'artist', 'album', 'albumArtist', 'composer', 'genre', 'track', 'disc', 'year', 'lyrics', 'lyricsSrc', 'fav', 'plays', 'last', 'added'];
function backup() {
  const key = s => `${s.size}|${s.file}`;
  const data = { app: 'dhunn', format: 2, saved: new Date().toISOString(), songs: [...songs.values()].map(s => ({ key: key(s), ...Object.fromEntries(KEEP.map(k => [k, s[k]])) })), playlists: [...lists.values()].map(l => ({ name: l.name, created: l.created, songs: l.ids.map(i => songs.get(i)).filter(Boolean).map(key) })) };
  return handOver(new File([JSON.stringify(data)], `dhunn-backup-${data.saved.slice(0, 10)}.json`, { type: 'application/json' }));
}
async function restoreFrom(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { /* below */ }
  if (!['dhunn', 'sur'].includes(d?.app) || !Array.isArray(d.songs)) return toast('That is not a Dhunn backup file');
  const byKey = new Map([...songs.values()].map(s => [`${s.size}|${s.file}`, s])), hit = [];
  for (const b of d.songs) { const s = byKey.get(b.key); if (s) { for (const k of KEEP) if (k in b && b[k] !== undefined) s[k] = typeof s[k] === 'number' ? Number(b[k]) || 0 : String(b[k] ?? ''); hit.push(s); } }
  const pl = [];
  for (const l of d.playlists || []) {
    const ids = l.songs.map(k => byKey.get(k)?.id).filter(Boolean), old = [...lists.values()].find(x => x.name === l.name);
    const n = old || { id: uid(), name: String(l.name), ids: [], created: Number(l.created) || Date.now() };
    n.ids = [...new Set([...n.ids, ...ids])]; n.mod = Date.now(); lists.set(n.id, n); pl.push(n);
  }
  hit.forEach(s => { s.mod = Date.now(); searchCache.delete(s); });
  await store.write({ songs: hit, playlists: pl }); index(); render(); mini(); C.soon();
  toast(`Restored ${count(hit.length, 'song')} and ${count(pl.length, 'playlist')}.${hit.length < d.songs.length ? ` ${d.songs.length - hit.length} are not in your library yet: add the files, then restore again.` : ''}`);
}

/* ---------- online storage ---------- */
const delText = w => (C.connected() ? `This deletes ${w} from your online storage and all your devices. To only free up this device, switch off Keep on this device instead.` : `This removes ${w} from Dhunn. Your original files are not touched.`);
const policy = () => JSON.stringify([{ AllowedOrigins: [location.origin], AllowedMethods: ['GET', 'PUT', 'HEAD', 'DELETE'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }], null, 2);
const hooks = {
  songs, covers, lists, wanted, status: strip,
  changed() { index(); if (!picked && !reordering && document.activeElement?.id !== 'q' && !$('#sheet').open) render(); mini(); P.prepareNext(); },
  arrived(id) {
    document.querySelectorAll(`#view .row[data-id="${id}"]`).forEach(r => { r.classList.remove('away'); const t = r.querySelector('.tx > span'); if (t && !t.querySelector('.kept')) t.insertAdjacentHTML('afterbegin', icon('save', 'kept')); });
    const k = $('#view .switch[data-act=keep]'); if (k) k.outerHTML = keeper(k.dataset.pin, (shown.main || []).map(i => songs.get(i)).filter(Boolean));
  },
  drop: ids => remove(ids, true),
  // The same file was added on two devices before they were connected: adopt the online copy's id.
  async rekey(s, id) {
    const old = s.id, b = await store.get('files', old), n = { ...s, id, cloud: 1 }, touched = [...lists.values()].filter(l => l.ids.includes(old));
    touched.forEach(l => { l.ids = l.ids.map(i => (i === old ? id : i)); l.mod = Date.now(); });
    await store.write({ songs: [n], files: b ? [[b, id]] : [], playlists: touched }, { songs: [old], files: [old] });
    songs.delete(old); songs.set(id, n); if (C.local.delete(old)) C.local.add(id); if (C.pins.delete('s:' + old)) C.pins.add('s:' + id);
    P.q.ids = P.q.ids.map(i => (i === old ? id : i)); if (P.q.base) P.q.base = P.q.base.map(i => (i === old ? id : i)); await C.savePins();
  },
};

/* ---------- actions ---------- */
const saveSet = () => store.setKv('settings', set);
const idsHere = () => shown.main || [];
const LISTNAMES = { top: 'Most played', added: 'Recently added', stat: 'Your listening' };
const ctxFor = l => ({ name: route().page ? playCtx : LISTNAMES[l] || playCtx || 'Your library', href: location.hash || '#home' });
let quiet = 0;
const A = {
  back() { if (history.state?.dhunn && history.length > 1) history.back(); else location.hash = '#' + route().tab; },
  nav(e) { location.hash = `#${route().tab}/${e.to}`; },
  add() { job ? toast('Still adding the last batch') : $('#pick').click(); },
  adddir() { $('#pickdir').click(); },
  stopjob() { if (job) job.stop = true; },
  play(e) { P.start(shown[e.l], +e.i, P.q.shuffle, ctxFor(e.l)); remember(); },
  run(e) { P.start(idsHere(), e.shuffle ? -1 : 0, !!e.shuffle, ctxFor('main')); remember(); },
  radiohere() { const r = route(), g = (r.page === 'artist' ? ix.artists : ix.composers).get(r.arg); if (g) P.start(radio(g.songs.slice(0, 8), [...songs.values()], { lists: [...lists.values()] }), 0, false, { name: `${g.name} radio`, href: location.hash }); },
  radiofrom(e) { closeSheet(); const s = songs.get(e.id); P.start(radio([s], [...songs.values()], { lists: [...lists.values()] }), 0, false, { name: `${s.title} radio`, href: '' }); toast('Radio started from this song'); },
  shuffleall() { P.start([...songs.keys()].filter(ready), -1, true, { name: 'Your library', href: '#library' }); },
  playfav() { P.start(smart('fav').map(s => s.id), 0, P.q.shuffle, { name: 'Favourites', href: '#home/smart/fav' }); },
  toggle: () => P.toggle(), skip: () => P.skip(), prev: () => P.back(),
  jump(e) { P.jump(+e.i); }, dequeue(e) { P.dropAt(+e.i); },
  shuffle() { P.setShuffle(!P.q.shuffle); }, repeat: () => P.cycleRepeat(),
  open: () => openPlayer(), close: () => closePlayer(),
  panel(e) { panel = panel === e.p ? 'cover' : e.p; full(); },
  line(e) { touched = 0; P.seek(lines[+e.i].t); },
  async fav(e) {
    const s = songs.get(e.id); s.fav = s.fav ? 0 : Date.now(); await saveSong(s);
    P_().querySelector('[data-act=fav]')?.setAttribute('aria-pressed', !!s.fav);
    if ($('#sheet').open) closeSheet();
    if (!P_().open) render(); toast(s.fav ? 'Added to favourites' : 'Removed from favourites');
  },
  lib(e) { set.libTab = e.t; picked = null; saveSet(); render(false); $('#view').scrollTop = 0; },
  only() { set.here = !set.here; saveSet(); render(false); },
  sort() {
    if (set.libTab === 'albums') return sheet(`<h2>Sort albums by</h2><div class="menu">${[['name', 'Name'], ['artist', 'Artist'], ['year', 'Year'], ['added', 'Recently added']].map(([k, t]) => item('albumsort', '', t + (set.albumSort === k ? icon('check', 'end') : ''), `data-k="${k}"`)).join('')}</div>`);
    sheet(`<h2>Sort songs by</h2><div class="menu">${[['title', 'Title'], ['artist', 'Artist'], ['album', 'Album'], ['year', 'Year'], ['added', 'Recently added'], ['plays', 'Most played']].map(([k, t]) => item('sortby', '', t + (set.sort === k ? icon('check', 'end') : ''), `data-k="${k}"`)).join('')}</div><div class="menu">${item('select', 'check', 'Select songs')}</div>`);
  },
  sortby(e) { set.sort = e.k; saveSet(); closeSheet(); render(false); $('#view').scrollTop = 0; },
  albumsort(e) { set.albumSort = e.k; saveSet(); closeSheet(); render(false); },
  select() { closeSheet(); picked = new Set(); render(); },
  unselect() { picked = null; render(); },
  pick(e, el) {
    const id = shown[e.l][+e.i], on = !picked.has(id); on ? picked.add(id) : picked.delete(id);
    el.setAttribute('aria-pressed', on); el.closest('.row').classList.toggle('sel', on); $('#bar').innerHTML = selectBar();
  },
  seladd() { picked.size ? chooseList([...picked]) : toast('Choose some songs first'); },
  seledit() { picked.size ? bulkSheet([...picked]) : toast('Choose some songs first'); },
  seldel() { const ids = [...picked]; ids.length ? ask(`Delete ${count(ids.length, 'song')}?`, delText('them'), 'Delete', () => { picked = null; return remove(ids); }) : toast('Choose some songs first'); },
  songmenu(e) {
    const s = songs.get(e.id); if (!s) return;
    const d = `data-id="${s.id}"`, inList = route().page === 'playlist' && !P_().open;
    sheet(`<div class="who">${img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></div>
      <div class="menu">${item('nextup', 'next', 'Play next', d)}${item('enqueue', 'queue', 'Add to queue', d)}${item('radiofrom', 'radio', 'Start radio', d)}${item('tolist', 'plus', 'Add to playlist…', d)}${item('fav', 'heart', s.fav ? 'Remove from favourites' : 'Add to favourites', d)}</div>
      <div class="menu">${s.album ? item('goalbum', 'library', 'Go to album', d) : ''}${item('goartist', 'search', 'Go to artist', d)}${C.connected() ? item('keepsong', 'save', C.local.has(s.id) ? 'Remove from this device' : 'Keep on this device', d) : ''}${!s.lyrics && navigator.onLine ? item('findlyrics', 'words', 'Find lyrics', d) : ''}${item('edit', 'edit', 'Edit details and lyrics', d)}${item('export', 'share', 'Save a copy of the file', d)}</div>
      <div class="menu">${inList ? item('unlist', 'x', 'Remove from this playlist', d) : ''}${item('del', 'trash', C.connected() ? 'Delete everywhere' : 'Delete from Dhunn', d, 'bad')}</div>`);
  },
  playermenu() {
    const s = P.current(); if (!s) return; const d = `data-id="${s.id}"`;
    sheet(`<div class="who">${img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></div>
      <div class="menu">${item('radiofrom', 'radio', 'Start radio from this song', d)}${item('drive', 'car', 'Drive mode')}${item('sleep', 'moon', 'Sleep timer')}${P.outputs ? item('output', 'airplay', 'Play on another device') : ''}</div>
      <div class="menu">${item('tolist', 'plus', 'Add to playlist…', d)}${s.album ? item('goalbum', 'library', 'Go to album', d) : ''}${item('goartist', 'search', 'Go to artist', d)}${item('edit', 'edit', 'Edit details and lyrics', d)}</div>`);
  },
  nextup(e) { closeSheet(); P.playNext([e.id]); toast('Plays next'); },
  enqueue(e) { closeSheet(); P.enqueue([e.id]); toast('Added to queue'); },
  tolist(e) { chooseList([e.id]); },
  newwith() { sheet(nameForm('New playlist', '', 'Create'), async n => into(await makeList(n), pending)); },
  async intolist(e) { closeSheet(); await into(lists.get(e.id), pending); },
  goalbum(e) { leave(`#${route().tab}/album/${enc(albumKey(songs.get(e.id)))}`); },
  goartist(e) { leave(`#${route().tab}/artist/${enc(plain(artistsOf(songs.get(e.id))[0]))}`); },
  edit(e) { editSheet(songs.get(e.id)); },
  pickart() { $('#pickimg').click(); },
  async export(e) {
    const s = songs.get(e.id); closeSheet();
    try { const b = (await store.get('files', s.id)) || (await C.fetchSong(s)); if (b) handOver(new File([b], s.file, { type: b.type })); } catch (x) { toast(x.message); }
  },
  del(e) { const s = songs.get(e.id); ask(`Delete “${s.title}”?`, delText('it'), 'Delete', () => remove([s.id])); },
  async unlist(e) { const l = lists.get(route().arg); l.ids = l.ids.filter(i => i !== e.id); await saveList(l); closeSheet(); render(); },
  newlist() { sheet(nameForm('New playlist', '', 'Create'), async n => { const l = await makeList(n); location.hash = `#${route().tab}/playlist/${l.id}`; }); },
  fill(e) { filler(lists.get(e.id)); },
  fillpick(e, el) { const on = !chosen.has(e.id); on ? chosen.add(e.id) : chosen.delete(e.id); el.setAttribute('aria-pressed', on); el.closest('.row').classList.toggle('sel', on); $('[data-act=filldone]').textContent = chosen.size ? `Add ${chosen.size}` : 'Add'; },
  async filldone() { closeSheet(); if (chosen.size) await into(fillFor, [...chosen]); },
  listmenu() {
    const mine = route().page === 'playlist';
    sheet(`<div class="menu">${item('allnext', 'next', 'Play all next')}${item('allqueue', 'queue', 'Add all to queue')}${mine ? '' : item('alllist', 'plus', 'Add all to playlist…')}${item('select', 'check', 'Select songs')}</div>${mine ? `<div class="menu">${item('reorder', 'grip', 'Change order or remove songs')}${item('rename', 'edit', 'Rename')}${item('dellist', 'trash', 'Delete playlist', '', 'bad')}</div>` : ''}`);
  },
  allnext() { closeSheet(); P.playNext(idsHere()); toast('Plays next'); },
  allqueue() { closeSheet(); P.enqueue(idsHere()); toast('Added to queue'); },
  alllist() { chooseList(idsHere()); },
  reorder() { closeSheet(); reordering = !reordering; render(); },
  rename() { const l = lists.get(route().arg); sheet(nameForm('Rename playlist', l.name, 'Save'), async n => { l.name = n; await saveList(l); render(); }); },
  dellist() { const l = lists.get(route().arg); ask(`Delete “${l.name}”?`, 'The songs stay in your library.', 'Delete', async () => { await C.bury([l.id]); await store.write({}, { playlists: [l.id] }); lists.delete(l.id); C.soon(); location.hash = '#library'; }); },
  sleep() { sheet(`<h2>Stop the music</h2><div class="menu">${[15, 30, 45, 60, 90].map(m => item('sleepin', '', `In ${m} minutes`, `data-m="${m}"`)).join('')}${item('sleepin', '', 'At the end of this song', 'data-m="end"')}${P.sleep.at || P.sleep.end ? item('sleepin', 'x', 'Turn off the timer', 'data-m="0"') : ''}</div>`); },
  sleepin(e) { closeSheet(); P.setSleep(e.m === 'end' ? 'end' : +e.m); toast(e.m === 'end' ? 'Stops after this song' : +e.m ? `Stops in ${e.m} minutes` : 'Timer off'); },
  theme(e) { set.theme = e.t; saveSet(); paint(); render(); },
  backdrop(e) { if (e.b === 'photo' && !photo) return $('#pickbg').click(); set.backdrop = e.b; saveSet(); backdrop(); paint(); render(); },
  pickphoto() { $('#pickbg').click(); },
  lyricsauto(e, el) { set.lyricsAuto = !set.lyricsAuto; saveSet(); el.setAttribute('aria-checked', set.lyricsAuto); if (set.lyricsAuto) autoLyrics(P.current()); },
  async findlyrics(e) {
    closeSheet(); const s = songs.get(e.id); toast('Looking for lyrics…');
    try { await findLyrics(s); } catch (x) { toast(x.message || 'The lyrics service did not answer'); }
  },
  backup, restore() { $('#pickjson').click(); },
  importlists() { closeSheet(); $('#picklist').click(); },
  async copymissing() { try { await navigator.clipboard.writeText(lastMissing); toast('Copied the missing songs'); } catch { sheet(`<h2>Missing songs</h2><textarea rows="14" readonly>${esc(lastMissing)}</textarea>`); } },
  wipe() {
    ask('Delete everything on this device?', `This removes ${count(songs.size, 'song')}, your playlists and your listening history from this device. ${C.connected() ? 'Your online storage keeps its copy.' : 'It cannot be undone.'}`, 'Delete everything', async () => {
      P.stop(); await C.disconnect(); await store.wipe(); C.local.clear(); C.pins.clear(); for (const k in C.gone) delete C.gone[k];
      photo = null; set.backdrop = 'art'; backdrop(); songs.clear(); covers.clear(); lists.clear(); recents = []; searches = []; monthPlays.clear(); index(); paint(GOLD); location.hash = '#home'; render(); toast('Everything was deleted');
    });
  },
  no: closeSheet,
  async yes() { const f = sheetDone; closeSheet(); await f?.(); },
  update() { hideToast(); waiting?.postMessage('update'); },
  async keep(e, el) {
    const on = !C.pins.has(e.pin); el.setAttribute('aria-checked', on);
    on ? C.pins.add(e.pin) : C.pins.delete(e.pin);
    if (!on) { idsHere().forEach(i => C.pins.delete('s:' + i)); await tidy(idsHere()); }
    await C.savePins(); render(); if (on) C.now();
  },
  async keepsong(e) {
    closeSheet();
    if (!C.local.has(e.id)) { C.pins.add('s:' + e.id); await C.savePins(); toast('Downloading to this device'); return C.now(); }
    C.pins.delete('s:' + e.id); await C.savePins();
    toast((await tidy([e.id])) ? 'Removed from this device. It still streams.' : wanted().has(e.id) ? 'It stays: an album or playlist it belongs to is kept on this device' : 'It stays until it has been uploaded'); render();
  },
  cloud() {
    sheet(`<h2>Connect online storage</h2><p>Use a private bucket at Cloudflare R2 or another S3-compatible service. The setup guide that comes with Dhunn has the steps.</p><form data-form="cloud"><button type="button" class="go alt" data-act="copypolicy">Copy the CORS policy for your bucket</button><label>Storage address, ending in the bucket name<input name="address" type="url" inputmode="url" placeholder="https://….r2.cloudflarestorage.com/my-music" required autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Access key ID<input name="id" required autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Secret access key<input name="secret" type="password" required autocomplete="off"></label><p id="cloudbad" class="bad" role="alert"></p><button class="go">Connect</button><p class="fine">The keys are saved on this device only.</p></form>`);
  },
  async copypolicy() { try { await navigator.clipboard.writeText(policy()); toast('Copied. Paste it under CORS policy in your bucket settings.'); } catch { sheet(`<h2>CORS policy</h2><textarea rows="14" readonly>${esc(policy())}</textarea>`); } },
  syncnow() { return C.now(); },
  pausecloud() { C.pause(); toast('Pausing after the current songs'); },
  freeup() {
    const n = [...songs.values()].filter(s => s.cloud && C.local.has(s.id)).length;
    n ? ask('Remove all downloads?', `${count(n, 'song')} will be removed from this device and stream from your online storage instead.`, 'Remove downloads', async () => {
      C.pins.clear(); [...songs.values()].filter(s => !s.cloud).forEach(s => C.pins.add('s:' + s.id)); await C.savePins(); await tidy([...songs.keys()]); render(); toast('Downloads removed');
    }) : toast('No downloads to remove');
  },
  unlink() {
    const away = [...songs.values()].filter(s => !C.local.has(s.id)).map(s => s.id);
    ask('Disconnect this device?', `Your online storage keeps everything. ${away.length ? `${count(away.length, 'song')} that ${away.length === 1 ? 'is' : 'are'} not on this device will disappear from it until you connect again.` : 'All your songs are on this device, so nothing disappears.'}`, 'Disconnect', async () => {
      await C.disconnect(); if (away.length) await remove(away, true);
      for (const s of songs.values()) s.cloud = 0; for (const c of covers.values()) c.up = 0;
      await store.write({ songs: [...songs.values()], covers: [...covers.values()] }); render(); toast('Disconnected');
    });
  },
  drive() { closeSheet(); drive(true); },
  nodrive() { $('#drive').close(); wake?.release?.().catch(() => {}); wake = null; },
  output() { closeSheet(); P.chooseOutput(); },
  savequeue() { sheet(nameForm('Save queue as playlist', P.q.ctx?.name || 'Queue', 'Save'), async n => { await makeList(n, P.q.ids.slice(Math.max(0, P.q.i))); toast(`Saved as ${n}`); }); },
  clearqueue() { P.clearUpcoming(); },
  research(e) { query = e.q; const q = $('#q'); if (q) q.value = query; updateSearch(); },
  clearsearches() { searches = []; store.setKv('searches', searches); updateSearch(); },
  allresults() { allResults = true; updateSearch(); },
  range(e) { statRange = e.r; render(); },
  hour(e) { const h = +e.h; $('#hourline').textContent = `${h}:00 to ${h + 1}:00: ${span(+e.v)}`; },
};
function leave(h) { closeSheet(); if (P_().open) P_().close(); location.hash = h; }
function updateSearch() { allResults ||= false; $('#view').innerHTML = searchBody(); paintVirtual(true); }
function saveSearch() {
  const q = query.trim(); if (q.length < 2) return;
  searches = [q, ...searches.filter(x => plain(x) !== plain(q))].slice(0, 8); store.setKv('searches', searches).catch(() => {});
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  if (Date.now() - quiet < 450 && e.target.closest('#view, #mini, #player')) { e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-act]');
  if (el) {
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    if (route().tab === 'search' && el.closest('#view') && query.trim()) saveSearch();
    const r = A[el.dataset.act]?.(el.dataset, el);
    r?.catch?.(err => { console.error(err); toast(err?.name === 'QuotaExceededError' ? 'This device is out of storage' : 'That did not work. Try again.'); });
    return;
  }
  if (e.target.closest('#view a') && route().tab === 'search' && query.trim()) saveSearch();
  if (e.target.id === 'sheet') closeSheet();
});
document.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'name') { const n = v.n.trim(), fn = sheetDone; if (!n) return; closeSheet(); await fn(n); }
  if (f.dataset.form === 'edit') {
    const s = editing;
    for (const k of ['title', 'artist', 'album', 'albumArtist', 'composer', 'genre']) s[k] = v[k].trim();
    if (v.lyrics.trim() !== (s.lyrics || '').trim()) { s.lyrics = v.lyrics.trim(); s.lyricsSrc = s.lyrics ? 'you' : ''; }
    s.track = parseInt(v.track, 10) || 0; s.year = parseInt(v.year, 10) || 0;
    if (newArt) { s.cover = newArt; if (C.connected()) await C.coverUp(newArt).catch(() => {}); }
    await saveSong(s); closeSheet(); index(); render(); mini();
    if (P.current()?.id === s.id) { P.media(); paint(tintFor(s)); if (P_().open) full(); }
    toast('Saved');
  }
  if (f.dataset.form === 'bulk') {
    const ss = bulk.map(i => songs.get(i)).filter(Boolean);
    for (const s of ss) {
      for (const k of ['artist', 'album', 'albumArtist', 'composer', 'genre']) if (v[k].trim()) s[k] = v[k].trim();
      if (v.year.trim()) s.year = parseInt(v.year, 10) || 0;
      if (newArt) s.cover = newArt;
    }
    if (newArt && C.connected()) await C.coverUp(newArt).catch(() => {});
    await saveSong(...ss); picked = null; closeSheet(); index(); render(); mini(); toast(`${count(ss.length, 'song')} updated`);
  }
  if (f.dataset.form === 'cloud') {
    const b = f.querySelector('.go:not(.alt)'), err = $('#cloudbad'); b.disabled = true; b.textContent = 'Checking…'; err.textContent = '';
    try { await C.connect(C.parseAddress(v.address, v.id, v.secret)); closeSheet(); render(); toast('Connected'); await C.now(); render(); } catch (x) { err.textContent = x.message; }
    b.disabled = false; b.textContent = 'Connect';
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { query = e.target.value; allResults = false; updateSearch(); $('#view').scrollTop = 0; }
  if (e.target.id === 'fq') fillRows(e.target.value);
});
document.addEventListener('change', e => { if (e.target.id === 'q') saveSearch(); });
document.addEventListener('keydown', e => {
  if (e.target.matches('input, textarea')) { if ((e.key === 'Enter' && e.target.type === 'search') || e.key === 'Escape') e.target.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ' && !e.target.closest('button, a, [role=slider], [role=switch]')) { e.preventDefault(); P.toggle(); }
  else if (e.key === 'ArrowRight' && e.shiftKey) P.skip();
  else if (e.key === 'ArrowLeft' && e.shiftKey) P.back();
  else if (e.key === '/' && !$('#sheet').open) { e.preventDefault(); if (P_().open) P_().close(); location.hash = '#search'; setTimeout(() => $('#q')?.focus(), 60); }
});
const picker = (id, fn) => $(id).addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await fn(f); });
picker('#pick', addFiles); picker('#pickdir', addFiles); picker('#pickjson', f => restoreFrom(f[0])); picker('#pickbg', ([f]) => setPhoto(f)); picker('#picklist', importLists);
picker('#pickimg', async ([f]) => {
  newArt = await makeCover({ mime: f.type, data: new Uint8Array(await f.arrayBuffer()) });
  const box = $('.swap'); if (!newArt) return toast('That picture could not be read');
  box.querySelector('.art')?.replaceWith(Object.assign(document.createElement('img'), { className: 'art', src: coverUrl(newArt, true) }));
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer?.files.length) addFiles(e.dataTransfer.files); });
addEventListener('hashchange', () => { if (!history.state?.dhunn) history.replaceState({ dhunn: 1 }, ''); render(); });
let raf = 0;
$('#view').addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; onScroll(); }); }, { passive: true });
P_().addEventListener('close', () => { P_().style.transform = ''; if (dirty) { dirty = false; render(); } });
for (const ev of ['wheel', 'touchmove']) P_().addEventListener(ev, () => { touched = Date.now(); }, { passive: true });
let dirty = false;

// Rows: swipe right to play next, left to add to the queue, hold for the menu.
let sw = null;
document.addEventListener('pointerdown', e => {
  const fg = e.target.closest('#view .row .fg');
  if (!fg || e.button > 0 || picked || reordering || e.target.closest('[data-grip], .ic, .tick') || fg.parentNode.classList.contains('link')) return;
  const row = fg.parentNode;
  sw = { fg, row, x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false, moved: false };
  sw.t = setTimeout(() => { if (sw && !sw.on && !sw.moved) { quiet = Date.now(); const id = sw.row.dataset.id; sw = null; A.songmenu({ id }); } }, 520);
});
document.addEventListener('pointermove', e => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.on) {
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) { sw.moved = true; clearTimeout(sw.t); }
    if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { sw = null; return; }
    if (!(Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4)) return;
    sw.on = true; try { sw.fg.setPointerCapture(e.pointerId); } catch { /* fine */ }
  }
  sw.dx = dx;
  sw.fg.style.transform = `translateX(${Math.max(-150, Math.min(150, dx))}px)`;
  sw.row.dataset.swipe = dx > 0 ? 'next' : 'queue';
  sw.row.classList.toggle('armed', Math.abs(dx) > 84);
});
function endSwipe() {
  if (!sw) return;
  clearTimeout(sw.t); const s = sw; sw = null;
  if (!s.on) return;
  quiet = Date.now();
  s.fg.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; s.fg.style.transform = '';
  setTimeout(() => { s.fg.style.transition = ''; s.row.classList.remove('armed'); delete s.row.dataset.swipe; }, 240);
  if (Math.abs(s.dx) > 84) { const id = s.row.dataset.id; if (s.dx > 0) { P.playNext([id]); toast('Plays next'); } else { P.enqueue([id]); toast('Added to queue'); } }
}
document.addEventListener('pointerup', endSwipe);
document.addEventListener('pointercancel', () => { if (sw) { clearTimeout(sw.t); sw.fg.style.transform = ''; sw = null; } });
document.addEventListener('contextmenu', e => { const r = e.target.closest('#view .row[data-id]'); if (r && !picked) { e.preventDefault(); A.songmenu({ id: r.dataset.id }); } });

// The bar at the bottom: swipe sideways to change song, up to open the player.
let mg = null;
$('#mini').addEventListener('pointerdown', e => { if (e.target.closest('.ic')) return; mg = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, dy: 0, on: '' }; });
addEventListener('pointermove', e => {
  if (!mg || e.pointerId !== mg.id) return;
  mg.dx = e.clientX - mg.x; mg.dy = e.clientY - mg.y;
  if (!mg.on) { if (Math.abs(mg.dx) > 10 && Math.abs(mg.dx) > Math.abs(mg.dy)) mg.on = 'x'; else if (mg.dy < -12) mg.on = 'y'; else return; }
  const inner = $('#mini .mini-in'); if (mg.on === 'x' && inner) inner.style.transform = `translateX(${mg.dx}px)`;
});
addEventListener('pointerup', () => {
  if (!mg) return; const m = mg; mg = null;
  const inner = $('#mini .mini-in');
  if (inner) { inner.style.transition = 'transform .2s ease'; inner.style.transform = ''; setTimeout(() => { inner.style.transition = ''; }, 220); }
  if (m.on) quiet = Date.now();
  if (m.on === 'x' && Math.abs(m.dx) > 70) { m.dx < 0 ? P.skip() : P.back(); }
  else if (m.on === 'y' && m.dy < -36) openPlayer();
});

// The player: swipe the cover sideways to change song, pull down to close.
let pg = null;
P_().addEventListener('pointerdown', e => {
  const zone = e.target.closest('[data-drag]'); if (!zone || e.target.closest('button')) return;
  pg = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, dy: 0, on: '', cover: zone.classList.contains('cover') ? zone : null };
});
P_().addEventListener('pointermove', e => {
  if (!pg || e.pointerId !== pg.id) return;
  pg.dx = e.clientX - pg.x; pg.dy = e.clientY - pg.y;
  if (!pg.on) { if (pg.cover && Math.abs(pg.dx) > 10 && Math.abs(pg.dx) > Math.abs(pg.dy)) pg.on = 'x'; else if (pg.dy > 10 && pg.dy > Math.abs(pg.dx)) pg.on = 'y'; else return; }
  if (pg.on === 'x') pg.cover.style.transform = `translateX(${pg.dx}px) rotate(${pg.dx / 40}deg)`;
  else P_().style.transform = `translateY(${Math.max(0, pg.dy)}px)`;
});
P_().addEventListener('pointerup', () => {
  if (!pg) return; const g = pg; pg = null; if (!g.on) return;
  quiet = Date.now();
  if (g.on === 'x') {
    if (Math.abs(g.dx) > 80 && (g.dx < 0 || P.q.i > 0 || P.position() > 4)) { g.dx < 0 ? P.skip() : P.back(); requestAnimationFrame(() => { if (P_().open) full(g.dx < 0 ? 1 : -1); }); }
    else { g.cover.style.transition = 'transform .25s ease'; g.cover.style.transform = ''; }
  } else if (g.dy > 120) closePlayer();
  else { P_().style.transition = 'transform .25s ease'; P_().style.transform = ''; setTimeout(() => { P_().style.transition = ''; }, 260); }
});

// Sheets: drag the handle down to close.
let sg = null;
$('#sheet').addEventListener('pointerdown', e => { if (!e.target.closest('[data-grab]')) return; sg = { y: e.clientY, id: e.pointerId, dy: 0 }; e.target.setPointerCapture(e.pointerId); });
$('#sheet').addEventListener('pointermove', e => { if (!sg || e.pointerId !== sg.id) return; sg.dy = Math.max(0, e.clientY - sg.y); $('#sheet').style.transform = `translateY(${sg.dy}px)`; });
$('#sheet').addEventListener('pointerup', () => { if (!sg) return; const d = sg.dy; sg = null; $('#sheet').style.transform = ''; if (d > 90) closeSheet(); });
$('#sheet').addEventListener('close', () => { $('#sheet').style.transform = ''; });

// The A–Z index.
$('#rail').addEventListener('pointerdown', e => { e.preventDefault(); $('#rail').setPointerCapture(e.pointerId); railTo(e.clientY); $('#rail').onpointermove = ev => railTo(ev.clientY); });
$('#rail').addEventListener('pointerup', () => { $('#rail').onpointermove = null; });

// Drag a row by its handle to reorder the queue or a playlist.
document.addEventListener('pointerdown', e => {
  const grip = e.target.closest('[data-grip]'); if (!grip) return;
  e.preventDefault();
  const row = grip.closest('.row'), box = row.parentNode, sc = box.closest('.stage, #view'); let y0 = e.clientY;
  grip.setPointerCapture(e.pointerId); row.classList.add('drag');
  const mid = n => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; };
  const move = ev => {
    const r = sc.getBoundingClientRect(); if (ev.clientY < r.top + 60) sc.scrollTop -= 10; else if (ev.clientY > r.bottom - 60) sc.scrollTop += 10;
    for (let n = row.previousElementSibling; n && ev.clientY < mid(n); n = row.previousElementSibling) { y0 -= n.offsetHeight; box.insertBefore(row, n); }
    for (let n = row.nextElementSibling; n && ev.clientY > mid(n); n = row.nextElementSibling) { y0 += n.offsetHeight; box.insertBefore(n, row); }
    row.style.transform = `translateY(${ev.clientY - y0}px)`;
  };
  const up = async () => {
    grip.removeEventListener('pointermove', move); row.classList.remove('drag'); row.style.transform = '';
    const ids = [...box.children].map(r => r.dataset.id);
    if (box.dataset.list === 'queue') { const { q } = P; P.reorder([...q.ids.slice(0, q.i + 1), ...ids, ...q.ids.slice(q.i + 1 + ids.length)], q.i); }
    else { const l = lists.get(route().arg); if (l) { l.ids = ids; await saveList(l); render(); } }
  };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up, { once: true }); grip.addEventListener('pointercancel', up, { once: true });
});

/* ---------- player events ---------- */
function onPlayer(ev, s, n) {
  if (ev === 'time') { const c = P.current(); if (c && !c.dur && P.duration()) { c.dur = P.duration(); store.write({ songs: [c] }); } return tick(); }
  if (ev === 'state') return state();
  if (ev === 'song') {
    const c = P.current(); paint(tintFor(c)); mini(); mark(); drive();
    if (P_().open) full();
    clearTimeout(onPlayer.t); onPlayer.t = setTimeout(() => { const x = P.current(); if (x) { measure(x); autoLyrics(x); } }, 1500);
    return;
  }
  if (ev === 'queue') { mini(); if (P_().open) full(); return; }
  if (ev === 'heard' && s) { s.plays = (s.plays || 0) + 1; s.last = Date.now(); store.write({ songs: [s] }).catch(() => {}); monthPlays.set(s.id, (monthPlays.get(s.id) || 0) + 1); if (!P_().open) dirty = true; }
  if (ev === 'listened' && s) store.log({ t: Date.now(), id: s.id, s: n }).catch(() => {});
  if (ev === 'broken') toast(C.local.has(s.id) ? `“${s.title}” could not be played. Delete it and add the file again.` : `“${s.title}” is not on this device and could not be streamed.`);
  if (ev === 'outputs' && P_().open) full();
}

/* ---------- start ---------- */
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => paint());
let waiting = null;
async function worker() {
  if (!('serviceWorker' in navigator)) return;
  let had = !!navigator.serviceWorker.controller, done = false;
  const offer = w => { waiting = w; toast('A new version of Dhunn is ready', 'update', 'Update'); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } had = true; });
  const r = await navigator.serviceWorker.register('sw.js');
  if (r.waiting && navigator.serviceWorker.controller) offer(r.waiting);
  r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
}

try {
  await store.open();
  const [a, b, c, d, rc, sc, log] = await Promise.all([store.all('songs'), store.all('covers'), store.all('playlists'), store.get('kv', 'settings'), store.get('kv', 'recents'), store.get('kv', 'searches'), store.all('log')]);
  a.forEach(s => { s.composer ??= ''; songs.set(s.id, s); }); b.forEach(x => covers.set(x.id, x)); c.forEach(x => lists.set(x.id, x));
  Object.assign(set, d); recents = rc || []; searches = sc || [];
  await loadPhoto().catch(() => {}); backdrop();
  const since = Date.now() - 30 * DAY; for (const e of log) if (e.t >= since && e.s >= 30) monthPlays.set(e.id, (monthPlays.get(e.id) || 0) + 1);
  paint(GOLD); index(); await C.init(hooks);
  const source = async id => { const f = C.local.has(id) && await store.get('files', id); return f ? URL.createObjectURL(f) : ready(id) ? C.link(id) : null; };
  P.init(songs, onPlayer, {
    source, ready, ahead: id => C.fetchSong(songs.get(id)), order: ids => spread(ids, id => leadArtist(songs.get(id) || {})),
    cover: async s => { const x = covers.get(s.cover); if (!x) return new URL('icons/icon-512.png', location.href).href; return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(null); f.readAsDataURL(x.full); }); },
  });
  for (const ev of ['online', 'offline']) addEventListener(ev, () => { if (!picked && !reordering && document.activeElement?.id !== 'q' && !$('#sheet').open) render(); P.prepareNext(); if (ev === 'online') C.soon(1500); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { state(); if (Date.now() - C.status.at > 600000) C.soon(500); } });
  history.replaceState({ dhunn: 1 }, '');
  render(); await P.restore(); mini(); paint(tintFor(P.current()));
  C.soon(800); setTimeout(retint, 3000);
} catch (e) {
  console.error(e);
  $('#view').innerHTML = blank('Dhunn could not open its library', 'Close any other Dhunn windows and open the app again. Private browsing blocks storage, so use a normal window.');
}
worker().catch(() => {});
