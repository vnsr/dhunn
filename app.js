import * as store from './store.js';
import * as P from './player.js';
import * as C from './cloud.js';
import { readTags, parseLrc } from './tags.js';

const VERSION = '1.0.0';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const enc = encodeURIComponent;
const uid = () => crypto.randomUUID();
const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const long = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const size = b => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(b ? 1 : 0, Math.round(b / 1e6)) + ' MB');
const count = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
const artistOf = s => s.artist || 'Unknown artist';
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const songs = new Map(), covers = new Map(), lists = new Map();
let albums = new Map(), artists = new Map();
let set = { theme: 'auto', sort: 'title', libTab: 'songs', here: false };
let query = '', picked = null, reordering = false, panel = 'cover', shown = {}, job = null;

/* ---------- icons ---------- */
const I = {
  save: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500v8M8.7 12.5 12 15.800l3.3-3.3"/>',
  home: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>',
  library: '<path d="M5 4v16M10 4v16M14.5 4.6l4.8 15"/>',
  lists: '<path d="M4 6.5h16M4 12h9M4 17.5h7"/><path d="M16.5 19.5v-8l4 1.5"/><circle cx="14.8" cy="19" r="1.8"/>',
  settings: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.3"/><circle cx="8.5" cy="17" r="2.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="m14.5 5-7 7 7 7"/>', down: '<path d="m5 9 7 7 7-7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  more: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></g>',
  play: '<path d="M7.5 4.8v14.4L19.5 12z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4" stroke-linecap="butt"/>',
  next: '<path d="M5 5.5v13l10-6.5z" fill="currentColor"/><path d="M18.5 5.5v13"/>', prev: '<path d="M19 5.5v13L9 12z" fill="currentColor"/><path d="M5.5 5.5v13"/>',
  shuffle: '<path d="M3.5 7H7c5 0 5 10 10 10h3.5M3.5 17H7c1.6 0 2.7-1 3.5-2.3M13.5 9.3C14.3 8 15.4 7 17 7h3.500M18 4.5 20.5 7 18 9.500M18 14.500l2.5 2.5-2.5 2.5"/>',
  repeat: '<path d="M4 11V9.500A2.5 2.5 0 0 1 6.5 7H19M16.5 4.5 19 7l-2.5 2.500M20 13v1.500a2.5 2.5 0 0 1-2.5 2.500H5M7.5 14.5 5 17l2.5 2.5"/>',
  heart: '<path d="M12 19.500S4 14.8 4 9.300A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.300c0 5.5-8 10.2-8 10.200z"/>',
  moon: '<path d="M19.5 14.500A8 8 0 0 1 9.5 4.500a8 8 0 1 0 10 10z"/>', words: '<path d="M4 6h16M4 11h11M4 16h14"/>', queue: '<path d="M4 6h16M4 11h16M4 16h8M15 14.500v5l4.5-2.500z"/>',
  grip: '<path d="M5 9h14M5 15h14"/>', search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>', check: '<path d="m5 12.5 4.5 4.500L19 7"/>', sort: '<path d="M8 5v14M4.5 15.5 8 19l3.5-3.500M14 7h6M14 12h4.500M14 17h3"/>',
};
const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const btn = (act, ic, label, data = '', c = '') => `<button class="ic ${c}" data-act="${act}" ${data} aria-label="${esc(label)}">${icon(ic)}</button>`;

/* ---------- covers ---------- */
// Songs without artwork get a sleeve drawn from their name: a string vibrating in one of its harmonics.
const SLEEVES = [['#c2185b', '#ffd9a0'], ['#e3a92f', '#4a1030'], ['#17707a', '#ffd3e0'], ['#4b3f9e', '#ffcf6b'], ['#d6502b', '#fff0cf'], ['#2f7d4f', '#ffe3a3']];
const made = new Map();
function sleeve(name) {
  let h = 7; for (const c of name) h = (h * 31 + c.codePointAt(0)) >>> 0;
  const [bg, ink] = SLEEVES[h % SLEEVES.length], n = 1 + ((h >>> 5) % 5), key = bg + n;
  if (!made.has(key)) {
    let d = '';
    for (const a of [1, .72, .44, .16, -.16, -.44, -.72, -1]) {
      let p = '';
      for (let x = 0; x <= 60; x++) p += `${x ? 'L' : 'M'}${(10 + x * 80 / 60).toFixed(1)} ${(50 + a * 24 * Math.sin(n * Math.PI * x / 60)).toFixed(1)}`;
      d += `<path d="${p}"/>`;
    }
    made.set(key, 'data:image/svg+xml,' + enc(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="${bg}" d="M0 0h100v100H0z"/><g fill="none" stroke="${ink}" stroke-width="1.3">${d}</g><circle cx="10" cy="50" r="2.6" fill="${ink}"/><circle cx="90" cy="50" r="2.6" fill="${ink}"/></svg>`));
  }
  return made.get(key);
}
function art(s, full) {
  const c = s.cover && covers.get(s.cover);
  if (!c) return sleeve(s.album || s.title || s.name || '');
  return full ? (c.fullUrl ||= URL.createObjectURL(c.full)) : (c.thumbUrl ||= URL.createObjectURL(c.thumb));
}
const img = (s, full) => `<img class="art" src="${art(s, full)}" alt="" loading="lazy" decoding="async" draggable="false">`;

async function makeCover(pic) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-1', pic.data));
  const id = [...hash.slice(0, 10)].map(x => x.toString(16).padStart(2, '0')).join('');
  if (covers.has(id)) return id;
  const url = URL.createObjectURL(new Blob([pic.data], { type: pic.mime || 'image/jpeg' }));
  try {
    const im = new Image(); im.src = url; await im.decode();
    const draw = async (px, blob = true) => {
      const c = document.createElement('canvas'); c.width = c.height = px;
      const m = Math.min(im.naturalWidth, im.naturalHeight), g = c.getContext('2d');
      g.drawImage(im, (im.naturalWidth - m) / 2, (im.naturalHeight - m) / 2, m, m, 0, 0, px, px);
      return blob ? new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85)) : g.getImageData(0, 0, px, px).data;
    };
    const px = await draw(12, false); let r = 0, g = 0, b = 0, w = 0;
    for (let i = 0; i < px.length; i += 4) { const k = 8 + Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]); r += px[i] * k; g += px[i + 1] * k; b += px[i + 2] * k; w += k; }
    const c = { id, full: await draw(640), thumb: await draw(160), tint: hue(r / w, g / w, b / w) };
    await store.write({ covers: [c] }); covers.set(id, c);
    return id;
  } catch (e) { if (e?.name === 'QuotaExceededError') throw e; return ''; } finally { URL.revokeObjectURL(url); }
}
// Hue and a limited saturation, so white text stays readable on any cover's colour.
function hue(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const h = !d ? 190 : mx === r ? ((g - b) / d + 6) % 6 * 60 : mx === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return `${Math.round(h)} ${Math.round(Math.min(45, mx ? d / mx * 70 : 0))}%`;
}

/* ---------- library index ---------- */
function index() {
  albums = new Map(); artists = new Map();
  for (const s of songs.values()) {
    if (s.album) {
      const k = plain(s.album) + '|' + plain(s.albumArtist);
      let a = albums.get(k); if (!a) albums.set(k, a = { key: k, name: s.album, songs: [], added: 0, artist: s.albumArtist });
      a.songs.push(s); a.cover ||= s.cover; a.year ||= s.year; a.added = Math.max(a.added, s.added);
    }
    const k = plain(artistOf(s));
    let a = artists.get(k); if (!a) artists.set(k, a = { key: k, name: artistOf(s), songs: [] });
    a.songs.push(s); a.cover ||= s.cover;
  }
  for (const a of albums.values()) {
    a.songs.sort((x, y) => (x.disc || 1) - (y.disc || 1) || x.track - y.track || order(x.title, y.title));
    a.album = a.name;
    if (!a.artist) { const n = new Set(a.songs.map(artistOf)); a.artist = n.size > 1 ? 'Various artists' : [...n][0]; }
  }
}
const albumKey = s => plain(s.album) + '|' + plain(s.albumArtist);
const bySort = {
  title: (a, b) => order(a.title, b.title), artist: (a, b) => order(artistOf(a), artistOf(b)) || order(a.album, b.album) || a.track - b.track,
  added: (a, b) => b.added - a.added || order(a.title, b.title), plays: (a, b) => b.plays - a.plays || order(a.title, b.title),
};
const SMART = {
  fav: ['Favourites', a => a.filter(s => s.fav).sort((x, y) => y.fav - x.fav)],
  recent: ['Recently added', a => a.sort(bySort.added).slice(0, 100)],
  top: ['Most played', a => a.filter(s => s.plays).sort(bySort.plays).slice(0, 100)],
  dusty: ['Not played lately', a => a.filter(s => (s.last || s.added) < Date.now() - 30 * 864e5).sort((x, y) => (x.last || 0) - (y.last || 0)).slice(0, 100)],
};
const smart = k => SMART[k][1]([...songs.values()]);
const find = (a, f) => { const w = plain(query).split(/\s+/).filter(Boolean); return w.length ? a.filter(x => { const t = plain(f(x)); return w.every(y => t.includes(y)); }) : a; };

/* ---------- building blocks ---------- */
function rows(arr, o = {}) {
  const l = o.list || 'main'; shown[l] = arr.map(s => s.id);
  const now = P.current()?.id;
  return `<div class="rows" data-list="${l}">` + arr.map((s, i) => `<div class="row${s.id === now ? ' now' : ''}${picked?.has(s.id) ? ' sel' : ''}${ready(s.id) ? '' : ' away'}" data-id="${s.id}">
    <button class="hit" data-act="${picked ? 'pick' : 'play'}" data-l="${l}" data-i="${i}" ${picked ? `aria-pressed="${picked.has(s.id)}"` : ''}>
    ${o.numbers ? `<span class="no">${s.track || i + 1}</span>` : img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${C.connected() && C.local.has(s.id) ? icon('save', 'kept') : ''}${esc(o.sub ? o.sub(s) : artistOf(s))}</span></span></button>
    ${picked ? `<span class="tick">${icon('check')}</span>` : o.edit ? btn('unlist', 'x', 'Remove ' + s.title, `data-id="${s.id}"`) + `<span class="grip" data-grip>${icon('grip')}</span>`
      : `<span class="len">${s.dur ? clock(s.dur) : ''}</span>` + btn('songmenu', 'more', 'Options for ' + s.title, `data-id="${s.id}"`)}</div>`).join('') + '</div>';
}
const tile = (href, o, sub, round) => `<a class="tile${round ? ' round' : ''}" href="${href}">${img(o)}<b>${esc(o.name)}</b><span>${esc(sub)}</span></a>`;
const albumTile = a => tile('#album/' + enc(a.key), a, a.artist);
const runBar = () => `<div class="run"><button class="go" data-act="run">${icon('play')}Play</button><button class="go alt" data-act="run" data-shuffle="1">${icon('shuffle')}Shuffle</button></div>`;
const blank = (h, p, b = '') => `<div class="blank"><h2>${h}</h2><p>${p}</p>${b}</div>`;
// The "keep offline" switch on albums, playlists and lists.
function keeper(pin, a) {
  if (!C.connected() || !a.length) return '';
  const on = C.pins.has(pin), n = a.filter(s => C.local.has(s.id)).length;
  return `<button class="keep" role="switch" aria-checked="${on}" data-act="keep" data-pin="${esc(pin)}"><span class="tx"><b>Keep on this device</b><span>${n === a.length ? 'All songs play without internet' : n ? `${n} of ${a.length} on this device` : 'Streams from your online storage'}</span></span><i></i></button>`;
}
const total = a => a.reduce((n, s) => n + (s.dur || 0), 0);

/* ---------- screens ---------- */
const route = () => { const [p, ...r] = (location.hash.slice(1) || 'home').split('/'); return { p, a: decodeURIComponent(r.join('/')) }; };
const top = (t, right = '', below = '') => `<div class="line"><h1>${esc(t)}</h1>${right}</div>${below}`;
const sub = (t, right = '') => `<div class="line">${btn('back', 'back', 'Back')}<h1 class="small">${esc(t)}</h1>${right}</div>`;

const screens = {
  home() {
    const all = [...songs.values()];
    const install = isIOS && !installed ? `<div class="note"><b>First, add Dhunn to your Home Screen</b><p>In Safari tap Share, then Add to Home Screen, and open Dhunn from its icon. Music added here in the browser does not move across to the installed app.</p></div>` : '';
    if (!all.length) return [top('Dhunn'), install + blank('Add the songs you own', 'Save your music files to the Files app on this phone, or to iCloud Drive. Then choose them here. Dhunn keeps its own copy, so they play without internet.',
      `<div class="run"><button class="go" data-act="add">${icon('plus')}Add music</button>${C.connected() ? '' : '<button class="go alt" data-act="cloud">Use online storage</button>'}</div><p class="fine">Plays MP3, M4A, AAC, ALAC, FLAC, WAV and AIFF. Songs downloaded inside Spotify or Apple Music are locked to those apps and cannot be added.</p>`)];
    const recent = [...albums.values()].sort((a, b) => b.added - a.added).slice(0, 12), t = smart('top').slice(0, 6), dusty = smart('dusty').slice(0, 5), fav = smart('fav');
    return [top('Dhunn', btn('add', 'plus', 'Add music')), install +
      `<div class="run"><button class="go" data-act="shuffleall">${icon('shuffle')}Shuffle everything</button>${fav.length ? `<button class="go alt" data-act="playfav">${icon('heart')}Favourites</button>` : ''}</div>` +
      (recent.length ? `<h2>Latest albums</h2><div class="shelf">${recent.map(albumTile).join('')}</div>` : '') +
      (t.length ? `<h2><a href="#smart/top">Most played</a></h2>${rows(t, { list: 'top', sub: s => `${artistOf(s)}, ${count(s.plays, 'play')}` })}` : `<h2><a href="#smart/recent">Recently added</a></h2>${rows(smart('recent').slice(0, 8), { list: 'recent' })}`) +
      (dusty.length ? `<h2><a href="#smart/dusty">Not played lately</a></h2>${rows(dusty, { list: 'dusty' })}` : '')];
  },
  library() {
    const tabs = ['songs', 'albums', 'artists'].map(t => `<button role="tab" aria-selected="${set.libTab === t}" data-act="lib" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('');
    const head = picked ? selectBar() : top('Library', (set.libTab === 'songs' ? btn('sort', 'sort', 'Sort and select') : '') + btn('add', 'plus', 'Add music'),
      `<label class="find">${icon('search')}<input id="q" type="search" placeholder="Search songs, albums, artists" value="${esc(query)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div class="seg" role="tablist">${tabs}${C.connected() ? `<button class="only" data-act="only" aria-pressed="${set.here}">${icon('save')}Offline</button>` : ''}</div>`);
    return [head, libraryBody()];
  },
  album(k) {
    const a = albums.get(k); if (!a) return gone('This album is no longer in your library');
    return [picked ? selectBar() : sub(a.name, btn('listmenu', 'more', 'Album options')), `<div class="head">${img(a, true)}<div><h2>${esc(a.name)}</h2><a href="#artist/${enc(plain(a.artist))}">${esc(a.artist)}</a><p>${a.year ? a.year + ', ' : ''}${count(a.songs.length, 'song')}, ${long(total(a.songs))}</p></div></div>` +
      runBar() + keeper('album:' + a.key, a.songs) + rows(a.songs, { numbers: true })];
  },
  artist(k) {
    const a = artists.get(k), mine = [...albums.values()].filter(x => plain(x.artist) === k || x.songs.some(s => plain(artistOf(s)) === k));
    if (!a && !mine.length) return gone('This artist is no longer in your library');
    const list = (a ? a.songs : mine.flatMap(x => x.songs)).sort((x, y) => y.plays - x.plays || order(x.title, y.title));
    return [picked ? selectBar() : sub(a?.name || mine[0].artist, btn('listmenu', 'more', 'Artist options')), runBar() + (mine.length ? `<h2>Albums</h2><div class="shelf">${mine.sort((x, y) => (y.year || 0) - (x.year || 0)).map(albumTile).join('')}</div>` : '') + `<h2>Songs</h2>` + rows(list, { sub: s => s.album || 'Single' })];
  },
  playlists() {
    const mine = [...lists.values()].sort((a, b) => b.created - a.created);
    const line = (href, o, n) => `<a class="row" href="${href}"><span class="hit">${img(o)}<span class="tx"><b>${esc(o.name)}</b><span>${count(n, 'song')}</span></span></span></a>`;
    return [top('Playlists', btn('newlist', 'plus', 'New playlist')),
      `<div class="rows">${Object.keys(SMART).map(k => { const s = smart(k); return s.length ? line('#smart/' + k, { name: SMART[k][0], cover: s[0].cover }, s.length) : ''; }).join('')}</div>` +
      (mine.length ? `<h2>Yours</h2><div class="rows">${mine.map(l => line('#playlist/' + l.id, { name: l.name, cover: songs.get(l.ids.find(i => songs.get(i)?.cover))?.cover }, l.ids.filter(i => songs.has(i)).length)).join('')}</div>`
        : blank('Make your first playlist', 'Give it a name, then pick songs from your library.', `<button class="go" data-act="newlist">${icon('plus')}New playlist</button>`))];
  },
  playlist(id) {
    const l = lists.get(id); if (!l) return gone('This playlist was deleted');
    const a = l.ids.map(i => songs.get(i)).filter(Boolean);
    const right = reordering ? `<button class="text" data-act="reorder">Done</button>` : btn('fill', 'plus', 'Add songs', `data-id="${id}"`) + btn('listmenu', 'more', 'Playlist options');
    return [picked ? selectBar() : sub(l.name, right), a.length ? `<p class="fine">${count(a.length, 'song')}, ${long(total(a))}</p>${reordering ? '' : runBar() + keeper('playlist:' + id, a)}` + rows(a, { edit: reordering })
      : blank('No songs yet', 'Pick some from your library.', `<button class="go" data-act="fill" data-id="${id}">${icon('plus')}Add songs</button>`)];
  },
  smart(k) {
    if (!SMART[k]) return gone('Nothing here');
    const a = smart(k);
    return [picked ? selectBar() : sub(SMART[k][0], btn('listmenu', 'more', 'List options')), a.length ? runBar() + keeper('smart:' + k, a) + rows(a) : blank('Nothing here yet', 'Play a few songs or tap the heart on ones you like.')];
  },
  settings() {
    const opt = (v, t) => `<button role="radio" aria-checked="${set.theme === v}" data-act="theme" data-t="${v}">${t}</button>`;
    return [top('Settings'), `<h2>Music on this device</h2><p id="space">${count(songs.size, 'song')}</p><meter id="gauge" min="0" max="1" value="0" hidden></meter>
      <div class="menu"><button data-act="add">Add songs</button>${'webkitdirectory' in HTMLInputElement.prototype ? '<button data-act="adddir">Add a whole folder</button>' : ''}</div>
      <h2>Online storage</h2>${C.connected() ? `<p>Connected to ${esc(C.where())}.</p><p id="cloudline">${esc(cloudText())}</p><div class="menu"><button data-act="syncnow">Sync now</button><button data-act="freeup">Remove downloads from this device…</button><button class="bad" data-act="unlink">Disconnect this device…</button></div>`
      : `<p>Keep your whole collection in your own private storage, stream it from any of your devices, and choose what stays offline here.</p><div class="menu"><button data-act="cloud">Connect online storage</button></div>`}
      <h2>Appearance</h2><div class="seg" role="radiogroup" aria-label="Appearance">${opt('auto', 'Match phone')}${opt('light', 'Light')}${opt('dark', 'Dark')}</div>
      <h2>Backup</h2><p>Saves your playlists, favourites, play counts, lyrics and edits to a small file. It does not contain the music, so keep your original files too.</p>
      <div class="menu"><button data-act="backup">Save a backup</button><button data-act="restore">Restore from a backup</button></div>
      <h2>Good to know</h2><p>Deleting Dhunn from your Home Screen deletes its copy of your music on this device. ${C.connected() ? 'Your online storage is not affected.' : 'Songs stay on this device and are never uploaded.'}</p><p>Lyrics show up when the file contains them, when you add a matching .lrc file, or when you paste them in under Edit details.</p>
      <div class="menu"><button class="bad" data-act="wipe">Delete everything on this device</button></div><p class="fine">Dhunn ${VERSION}</p>`];
  },
};
const gone = t => [sub(''), blank(t, 'Go back to your library to keep listening.', '<a class="go" href="#library">Open library</a>')];
const selectBar = () => `<div class="line">${btn('unselect', 'x', 'Stop selecting')}<h1 class="small">${picked.size ? count(picked.size, 'song') : 'Choose songs'}</h1><button class="text" data-act="seladd">Add to…</button><button class="text bad" data-act="seldel">Delete</button></div>`;

const offlineOnly = () => set.here && C.connected();
const pool = () => [...songs.values()].filter(s => !offlineOnly() || C.local.has(s.id));
const hasHere = x => !offlineOnly() || x.songs.some(s => C.local.has(s.id));
const ready = id => C.local.has(id) || (!!songs.get(id)?.cloud && C.connected() && navigator.onLine);
// Every song the user asked to have on this device.
function wanted() {
  const out = new Set();
  for (const p of C.pins) {
    const i = p.indexOf(':'), t = p.slice(0, i), k = p.slice(i + 1);
    if (t === 's') out.add(k);
    if (t === 'album') albums.get(k)?.songs.forEach(s => out.add(s.id));
    if (t === 'playlist') lists.get(k)?.ids.forEach(x => out.add(x));
    if (t === 'smart' && SMART[k]) smart(k).forEach(s => out.add(s.id));
  }
  return out;
}
// Deletes local files nobody asked to keep. A file that is not safely online yet is never touched.
async function tidy(ids) {
  const keep = wanted(), out = ids.filter(i => !keep.has(i) && C.local.has(i) && songs.get(i)?.cloud);
  await store.write({}, { files: out }); out.forEach(i => C.local.delete(i));
  return out.length;
}

function libraryBody() {
  if (!songs.size) return blank('Your library is empty', 'Songs you add are listed here by title, album and artist.', `<button class="go" data-act="add">${icon('plus')}Add music</button>`);
  let out = '';
  if (set.libTab === 'songs') {
    const a = find(pool(), s => `${s.title} ${s.artist} ${s.album} ${s.genre}`).sort(bySort[set.sort]);
    out = a.length ? rows(a, { sub: s => (s.album ? `${artistOf(s)}, ${s.album}` : artistOf(s)) }) : '';
  } else if (set.libTab === 'albums') {
    const a = find([...albums.values()].filter(hasHere), x => `${x.name} ${x.artist}`).sort((x, y) => order(x.name, y.name));
    out = a.length ? `<div class="grid">${a.map(albumTile).join('')}</div>` : query ? '' : blank('No albums yet', 'None of your songs has an album name. You can set one with Edit details.');
  } else {
    const a = find([...artists.values()].filter(hasHere), x => x.name).sort((x, y) => order(x.name, y.name));
    out = a.length ? `<div class="grid">${a.map(x => tile('#artist/' + enc(x.key), x, count(x.songs.length, 'song'), true)).join('')}</div>` : '';
  }
  if (!out && !query && offlineOnly()) return blank('Nothing offline yet', 'Open an album or playlist and turn on Keep on this device.');
  return out || blank('No match', `Nothing under ${set.libTab} matches “${esc(query)}”. Try another tab or fewer letters.`);
}

const TABS = [['home', 'home', 'Home'], ['library', 'library', 'Library'], ['playlists', 'lists', 'Playlists'], ['settings', 'settings', 'Settings']];
const parent = { album: 'library', artist: 'library', playlist: 'playlists', smart: 'playlists' };
const scrolls = {}; let here = '';
function render(keep = true) {
  const { p, a } = route(), v = $('#view'), key = location.hash;
  if (here !== key) { scrolls[here] = v.scrollTop; picked = null; reordering = false; }
  shown = {};
  const [head, body] = (screens[p] || screens.home)(a);
  $('#bar').innerHTML = head; v.innerHTML = body; v.className = p;
  v.scrollTop = here !== key ? scrolls[key] || 0 : keep ? v.scrollTop : 0;
  here = key;
  const on = parent[p] || (screens[p] ? p : 'home');
  $('#tabs').innerHTML = TABS.map(([r, ic, t]) => `<a href="#${r}" ${on === r ? 'aria-current="page"' : ''}>${icon(ic)}<span>${t}</span></a>`).join('');
  if (p === 'settings') space();
}
async function space() {
  const e = await navigator.storage?.estimate?.().catch(() => null), el = $('#space');
  if (!el) return;
  const on = [...songs.values()].filter(s => C.local.has(s.id)), used = on.reduce((n, s) => n + s.size, 0), free = e?.quota ? e.quota - e.usage : 0;
  el.textContent = `${C.connected() ? `${on.length.toLocaleString()} of ${count(songs.size, 'song')} on this device` : count(songs.size, 'song')}, using ${size(used)}.${free ? ` About ${size(free)} more can be added.` : ''}`;
  if (e?.quota) { $('#gauge').hidden = false; $('#gauge').value = Math.min(1, e.usage / e.quota); }
}

/* ---------- mini player and full player ---------- */
function mini() {
  const s = P.current(), m = $('#mini'); m.hidden = !s; if (!s) return;
  m.innerHTML = `<i class="prog"></i><button class="hit" data-act="open" aria-label="Open player: ${esc(s.title)}">${img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></button>${btn('toggle', P.isPlaying() ? 'pause' : 'play', P.isPlaying() ? 'Pause' : 'Play')}${btn('skip', 'next', 'Next song')}`;
}
function tint(s) {
  const c = covers.get(s.cover)?.tint;
  $('#player').style.setProperty('--hue', c || '188 45%');
}
function full() {
  const s = P.current(), d = $('#player'); if (!s) { d.close(); return; }
  tint(s);
  d.innerHTML = `<div class="line" data-drag>${btn('close', 'down', 'Close player')}<span class="grab"></span>${btn('songmenu', 'more', 'Song options', `data-id="${s.id}"`)}</div>
    <div class="stage" data-panel="${panel}">${stage(s)}</div>
    <div class="what"><div class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></div>${btn('fav', 'heart', s.fav ? 'Remove from favourites' : 'Add to favourites', `data-id="${s.id}" aria-pressed="${!!s.fav}"`)}</div>
    <div class="string" role="slider" tabindex="0" aria-label="Position in song" aria-valuemin="0"><canvas></canvas><span class="a"></span><span class="b"></span></div>
    <div class="keys">${btn('shuffle', 'shuffle', 'Shuffle', `aria-pressed="${P.q.shuffle}"`)}${btn('prev', 'prev', 'Previous song')}${btn('toggle', P.isPlaying() ? 'pause' : 'play', P.isPlaying() ? 'Pause' : 'Play', '', 'big')}${btn('skip', 'next', 'Next song')}<button class="ic" data-act="repeat" aria-label="Repeat: ${{ off: 'off', all: 'all songs', one: 'this song' }[P.q.repeat]}" aria-pressed="${P.q.repeat !== 'off'}">${icon('repeat')}${P.q.repeat === 'one' ? '<em>1</em>' : ''}</button></div>
    <div class="foot">${[['lyrics', 'words', 'Lyrics'], ['queue', 'queue', 'Up next']].map(([p, ic, t]) => `<button data-act="panel" data-p="${p}" aria-pressed="${panel === p}">${icon(ic)}${t}</button>`).join('')}<button data-act="sleep" aria-pressed="${!!(P.sleep.at || P.sleep.end)}">${icon('moon')}${sleepText()}</button></div>`;
  Str.mount(d.querySelector('.string')); tick();
}
const sleepText = () => (P.sleep.end ? 'End of song' : P.sleep.at ? `${Math.max(1, Math.ceil((P.sleep.at - Date.now()) / 60000))} min` : 'Sleep');
let lines = null, lineAt = -1;
function stage(s) {
  lines = null; lineAt = -1;
  if (panel === 'lyrics') {
    if (!s.lyrics) return blank('No lyrics for this song', 'Add a .lrc file with the same name as the song file, or paste the words in.', `<button class="go" data-act="edit" data-id="${s.id}">Add lyrics</button>`);
    lines = parseLrc(s.lyrics);
    return `<div class="words">${lines ? lines.map((l, i) => `<button data-act="line" data-i="${i}">${esc(l.line) || '&nbsp;'}</button>`).join('') : s.lyrics.split(/\r?\n/).map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('')}</div>`;
  }
  if (panel === 'queue') {
    const a = P.q.ids.slice(P.q.i + 1, P.q.i + 101), more = P.q.ids.length - P.q.i - 1 - a.length;
    return a.length ? `<div class="rows" data-list="queue">${a.map((id, k) => { const x = songs.get(id); return `<div class="row" data-id="${id}"><button class="hit" data-act="jump" data-i="${P.q.i + 1 + k}">${img(x)}<span class="tx"><b>${esc(x.title)}</b><span>${esc(artistOf(x))}</span></span></button>${btn('dequeue', 'x', 'Remove ' + x.title, `data-i="${P.q.i + 1 + k}"`)}<span class="grip" data-grip>${icon('grip')}</span></div>`; }).join('')}</div>${more > 0 ? `<p class="fine">and ${count(more, 'more song')}</p>` : ''}`
      : blank('Nothing after this song', 'Use Add to queue on any song, or turn on repeat.');
  }
  return `<img class="cover" src="${art(s, true)}" alt="" draggable="false" data-drag>`;
}
function tick() {
  const d = P.duration(), t = P.position(), bar = $('#mini .prog');
  if (bar) bar.style.transform = `scaleX(${d ? t / d : 0})`;
  if (!$('#player').open) return;
  Str.time(t, d);
  if (lines) {
    let i = -1; while (i + 1 < lines.length && lines[i + 1].t <= t + 0.2) i++;
    if (i !== lineAt) {
      const el = $('.words').children; el[lineAt]?.classList.remove('on'); el[i]?.classList.add('on'); lineAt = i;
      const box = $('.stage'), e = el[i];
      if (e && Date.now() - touched > 3000) box.scrollTo({ top: e.offsetTop - box.clientHeight / 2 + e.clientHeight / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    }
  }
}
let touched = 0;

// The seek bar is a string. It hums while music plays, bends under your finger and rings when you let go.
const Str = {
  el: null, amp: 0, bend: 0, at: 0, t: 0, d: 0, raf: 0, held: false,
  mount(el) {
    this.el = el; this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.held = false;
    const at = e => { const r = this.cv.getBoundingClientRect(); this.at = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); this.bend = Math.max(-18, Math.min(18, e.clientY - r.top - r.height / 2)); };
    el.onpointerdown = e => { if (!this.d) return; el.setPointerCapture(e.pointerId); this.held = true; at(e); this.label(this.at * this.d); this.draw(); };
    el.onpointermove = e => { if (!this.held) return; at(e); this.label(this.at * this.d); this.draw(); };
    el.onpointerup = () => { if (!this.held) return; this.held = false; this.amp = 6 + Math.abs(this.bend) * 0.6; P.seek(this.at * this.d); this.run(); };
    el.onpointercancel = () => { this.held = false; this.draw(); };
    el.onkeydown = e => { const k = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -30, PageUp: 30 }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); this.amp = 8; P.seek(this.t + k); } };
    this.fit(); this.run();
  },
  fit() { if (!this.cv?.isConnected) return; const r = this.cv.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.cv.width = r.width * k; this.cv.height = r.height * k; this.g.setTransform(k, 0, 0, k, 0, 0); this.draw(); },
  time(t, d) { this.t = t; this.d = d; if (!this.held) this.label(t); if (!this.raf) { this.draw(); this.run(); } },
  label(t) { if (!this.el) return; this.el.querySelector('.a').textContent = clock(t); this.el.querySelector('.b').textContent = this.d ? '-' + clock(this.d - t) : ''; this.el.setAttribute('aria-valuemax', Math.round(this.d)); this.el.setAttribute('aria-valuenow', Math.round(t)); this.el.setAttribute('aria-valuetext', `${clock(t)} of ${clock(this.d)}`); },
  run() {
    if (this.raf) return;
    const step = () => {
      const rest = P.isPlaying() ? 2.6 : 0; this.amp += (rest - this.amp) * 0.07;
      const go = $('#player').open && !document.hidden && !calm.matches && (rest || this.amp > 0.15);
      if (!rest && this.amp <= 0.15) this.amp = 0;
      this.draw(); this.raf = go ? requestAnimationFrame(step) : 0;
    };
    this.raf = requestAnimationFrame(step);
  },
  draw() {
    const { g, w, h } = this; if (!g || !w) return;
    const m = h / 2, head = (this.held ? this.at : this.d ? Math.min(1, this.t / this.d) : 0) * w, now = performance.now() / 1000, amp = calm.matches ? 0 : this.amp;
    const y = x => this.held ? m + this.bend * (x < head ? x / (head || 1) : (w - x) / (w - head || 1)) : m + amp * (Math.sin(Math.PI * 3 * x / w) * Math.sin(now * 17) + 0.45 * Math.sin(Math.PI * 5 * x / w) * Math.sin(now * 26));
    g.clearRect(0, 0, w, h); g.lineCap = 'round';
    const line = (a, b, c, t) => { g.beginPath(); for (let x = a; x < b; x += 3) g.lineTo(x, y(x)); g.lineTo(b, y(b)); g.strokeStyle = c; g.lineWidth = t; g.stroke(); };
    line(head, w, 'rgba(255,255,255,.34)', 1.5); line(0, head, '#f0c772', 3);
    g.beginPath(); g.arc(head, y(head), this.held ? 10 : 6.5, 0, 7); g.fillStyle = '#fff'; g.fill();
  },
};
addEventListener('resize', () => Str.fit());
document.addEventListener('visibilitychange', () => { if (!document.hidden) { state(); tick(); } });

function state() { mini(); if ($('#player').open) { const b = $('#player .keys .big'), on = P.isPlaying(); b.innerHTML = icon(on ? 'pause' : 'play'); b.setAttribute('aria-label', on ? 'Pause' : 'Play'); const z = $('#player .foot').lastElementChild; z.innerHTML = icon('moon') + sleepText(); z.setAttribute('aria-pressed', !!(P.sleep.at || P.sleep.end)); Str.run(); } tick(); }
function mark() { const id = P.current()?.id; document.querySelectorAll('#view .row[data-id]').forEach(r => r.classList.toggle('now', r.dataset.id === id)); }
function onPlayer(ev, s) {
  if (ev === 'time') { const c = P.current(); if (c && !c.dur && P.duration()) { c.dur = P.duration(); store.write({ songs: [c] }); } return tick(); }
  if (ev === 'state') return state();
  if (ev === 'song') { mini(); mark(); if ($('#player').open) full(); return; }
  if (ev === 'queue') { if ($('#player').open) full(); return; }
  if (ev === 'heard' && s) { s.plays++; s.last = Date.now(); store.write({ songs: [s] }).catch(() => {}); }
  if (ev === 'broken') toast(C.local.has(s.id) ? `“${s.title}” could not be played. Delete it and add the file again.` : `“${s.title}” is not on this device and could not be streamed.`);
}

/* ---------- sheets, toast ---------- */
let sheetDone = null;
function sheet(html, done) { const d = $('#sheet'); sheetDone = done || null; d.innerHTML = `<div class="in">${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; }
const closeSheet = () => $('#sheet').close();
const item = (act, t, data = '', c = '') => `<button class="${c}" data-act="${act}" ${data}>${t}</button>`;
const ask = (title, text, yes, fn) => sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="menu"><button class="bad" data-act="yes">${yes}</button><button data-act="no">Keep</button></div>`, fn);
let toastT = 0;
function toast(t, act, label) {
  const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>${act ? `<button data-act="${act}">${label}</button>` : ''}`;
  try { if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); } catch { e.classList.add('show'); }
  clearTimeout(toastT); toastT = setTimeout(hideToast, act ? 12000 : 3500);
}
const hideToast = () => { const e = $('#toast'); try { e.hidePopover(); } catch { /* older browsers */ } e.classList.remove('show'); };

/* ---------- adding music ---------- */
const TYPES = { mp3: 'audio/mpeg', m4a: 'audio/mp4', m4b: 'audio/mp4', mp4: 'audio/mp4', alac: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', wav: 'audio/wav', aif: 'audio/aiff', aiff: 'audio/aiff', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg' };
const extOf = n => (/\.([^.]+)$/.exec(n)?.[1] || '').toLowerCase();
const stem = n => plain(n.replace(/\.[^.]+$/, ''));
function strip() {
  const el = $('#job'), st = C.status, t = { up: 'Uploading', down: 'Downloading' }[st.phase];
  const show = job ? [job.n, job.of, `Adding ${job.n} of ${job.of}. Keep Dhunn open.`, 'stopjob', 'Stop'] : t ? [st.n, st.of, `${t} ${Math.min(st.n + 1, st.of)} of ${st.of}. Keep Dhunn open.`, 'pausecloud', 'Pause'] : null;
  el.hidden = !show; if (show) el.innerHTML = `<i style="transform:scaleX(${show[0] / show[1]})"></i><span>${show[2]}</span><button class="text" data-act="${show[3]}">${show[4]}</button>`;
  const line = $('#cloudline'); if (line) line.textContent = cloudText();
}
const cloudText = () => { const s = C.status, up = [...songs.values()].filter(x => !x.cloud).length; return s.phase ? { sync: 'Syncing…', up: `Uploading ${s.n + 1} of ${s.of}`, down: `Downloading ${s.n + 1} of ${s.of}` }[s.phase] : s.error || (C.isPaused() ? 'Paused. Tap Sync now to carry on.' : up ? `${count(up, 'song')} still to upload.` : s.at ? `All songs are stored online. Last synced at ${new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'Not synced yet.'); };
let mute = 0; const probe = new Audio(); probe.preload = 'metadata'; probe.muted = true;
// → seconds, 0 when unknown, -1 when this device cannot decode the file
function lengthOf(blob) {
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
async function addFiles(files) {
  files = [...files];
  if (job || !files.length) return;
  const tracks = files.filter(f => TYPES[extOf(f.name)]), lrcs = files.filter(f => extOf(f.name) === 'lrc');
  if (!tracks.length && !lrcs.length) return toast('No music files in that selection');
  navigator.storage?.persist?.().catch(() => {});
  let lock; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
  job = { n: 0, of: tracks.length, stop: false }; mute = 0;
  const known = new Set([...songs.values()].map(s => `${s.size}|${s.title}|${s.artist}|${s.album}`));
  const bad = []; let added = 0, same = 0, words = 0, fullUp = false, lastDraw = Date.now();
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
      if (Date.now() - lastDraw > 4000 && !picked && document.activeElement?.id !== 'q') { index(); render(); lastDraw = Date.now(); }
    } catch (e) {
      if (e?.name === 'QuotaExceededError') { fullUp = true; break; }
      console.warn(e); bad.push([f.name, 'The file could not be read']);
    }
  }
  for (const f of lrcs) {
    const hit = [...songs.values()].filter(s => stem(s.file) === stem(f.name)); if (!hit.length) { bad.push([f.name, 'No song has the same file name']); continue; }
    const t = await f.text(); hit.forEach(s => { s.lyrics = t; s.mod = Date.now(); }); await store.write({ songs: hit }).catch(() => {}); words += hit.length;
  }
  job = null; strip(); lock?.release?.().catch(() => {}); await C.savePins(); C.soon(300);
  index(); render(); mini();
  const said = [added && count(added, 'song') + ' added', words && 'lyrics added to ' + count(words, 'song'), same && `${same} already in your library`].filter(Boolean).join(', ') || 'Nothing was added';
  if (fullUp || bad.length) sheet(`<h2>${esc(said[0].toUpperCase() + said.slice(1))}</h2>${fullUp ? '<p>The phone has no more room for Dhunn. Free up some storage, then add the remaining songs. Ones already added will be skipped.</p>' : ''}${bad.length ? `<p>${count(bad.length, 'file')} left out:</p><ul class="bad-list">${bad.slice(0, 200).map(([n, w]) => `<li><b>${esc(n)}</b>${esc(w)}</li>`).join('')}</ul>` : ''}<div class="menu"><button data-act="no">Done</button></div>`);
  else toast(said[0].toUpperCase() + said.slice(1));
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
  P.forget(g); index(); render(); mini(); if (!quiet) { toast(count(ids.length, 'song') + ' deleted'); C.soon(); }
}

/* ---------- playlists ---------- */
const nameForm = (title, value, yes) => `<h2>${title}</h2><form data-form="name"><input name="n" value="${esc(value)}" placeholder="Playlist name" maxlength="80" required autocomplete="off"><button class="go">${yes}</button></form>`;
const saveList = l => { l.mod = Date.now(); C.soon(); return store.write({ playlists: [l] }); };
const saveSong = s => { s.mod = Date.now(); C.soon(); return store.write({ songs: [s] }); };
async function makeList(name, ids = []) { const l = { id: uid(), name, ids: [...new Set(ids)], created: Date.now() }; lists.set(l.id, l); await saveList(l); return l; }
function chooseList(ids) {
  const mine = [...lists.values()].sort((a, b) => b.created - a.created);
  sheet(`<h2>Add ${ids.length === 1 ? '“' + esc(songs.get(ids[0]).title) + '”' : count(ids.length, 'song')} to</h2><div class="menu">${item('newwith', 'New playlist…')}${mine.map(l => item('intolist', esc(l.name), `data-id="${l.id}"`)).join('')}</div>`);
  pending = ids;
}
let pending = [];
async function into(l, ids) {
  const fresh = ids.filter(i => !l.ids.includes(i)); l.ids.push(...fresh); await saveList(l);
  picked = null; render(); toast(fresh.length ? `${count(fresh.length, 'song')} added to ${l.name}` : `Already in ${l.name}`);
}
let chosen = new Set(), fillFor = null;
function filler(l) {
  fillFor = l; chosen = new Set();
  sheet(`<div class="line stick"><label class="find">${icon('search')}<input id="fq" type="search" placeholder="Search songs" autocomplete="off"></label><button class="text" data-act="filldone">Add</button></div><div id="fl"></div>`);
  fillRows('');
}
function fillRows(text) {
  const keep = query; query = text;
  const a = find([...songs.values()].filter(s => !fillFor.ids.includes(s.id)), s => `${s.title} ${s.artist} ${s.album}`).sort(bySort.title); query = keep;
  $('#fl').innerHTML = a.length ? `<div class="rows">${a.slice(0, 400).map(s => `<div class="row${chosen.has(s.id) ? ' sel' : ''}"><button class="hit" data-act="fillpick" data-id="${s.id}" aria-pressed="${chosen.has(s.id)}">${img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></button><span class="tick">${icon('check')}</span></div>`).join('')}</div>${a.length > 400 ? '<p class="fine">Search to see more</p>' : ''}` : '<p>No songs left to add.</p>';
}

/* ---------- backup ---------- */
async function handOver(file) {
  if (isIOS && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* closed by the user */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const KEEP = ['title', 'artist', 'album', 'albumArtist', 'genre', 'track', 'disc', 'year', 'lyrics', 'fav', 'plays', 'last', 'added'];
function backup() {
  const key = s => `${s.size}|${s.file}`;
  const data = { app: 'dhunn', format: 1, saved: new Date().toISOString(), songs: [...songs.values()].map(s => ({ key: key(s), ...Object.fromEntries(KEEP.map(k => [k, s[k]])) })), playlists: [...lists.values()].map(l => ({ name: l.name, created: l.created, songs: l.ids.map(i => songs.get(i)).filter(Boolean).map(key) })) };
  return handOver(new File([JSON.stringify(data)], `dhunn-backup-${data.saved.slice(0, 10)}.json`, { type: 'application/json' }));
}
async function restoreFrom(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { /* handled below */ }
  if (d?.app !== 'dhunn' || !Array.isArray(d.songs)) return toast('That is not a Dhunn backup file');
  const byKey = new Map([...songs.values()].map(s => [`${s.size}|${s.file}`, s])), hit = [];
  for (const b of d.songs) { const s = byKey.get(b.key); if (s) { for (const k of KEEP) if (k in b) s[k] = typeof s[k] === 'number' ? Number(b[k]) || 0 : String(b[k] ?? ''); s.mod = Date.now(); hit.push(s); } }
  const pl = [];
  for (const l of d.playlists || []) {
    const ids = l.songs.map(k => byKey.get(k)?.id).filter(Boolean), old = [...lists.values()].find(x => x.name === l.name);
    const n = old || { id: uid(), name: String(l.name), ids: [], created: Number(l.created) || Date.now() }; n.ids = [...new Set([...n.ids, ...ids])]; n.mod = Date.now(); lists.set(n.id, n); pl.push(n);
  }
  await store.write({ songs: hit, playlists: pl }); index(); render(); mini(); C.soon();
  toast(`Restored ${count(hit.length, 'song')} and ${count(pl.length, 'playlist')}.${hit.length < d.songs.length ? ` ${d.songs.length - hit.length} not in your library yet: add the files, then restore again.` : ''}`);
}

/* ---------- online storage ---------- */
const delText = w => (C.connected() ? `This deletes ${w} from your online storage and all your devices. To only free up this phone, turn off Keep on this device instead.` : `This removes ${w} from Dhunn. Your original files are not touched.`);
const policy = () => JSON.stringify([{ AllowedOrigins: [location.origin], AllowedMethods: ['GET', 'PUT', 'HEAD', 'DELETE'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }], null, 2);
const hooks = {
  songs, covers, lists, wanted, status: strip,
  changed() { index(); if (!picked && !reordering && document.activeElement?.id !== 'q') render(); mini(); P.prepareNext(); },
  arrived(id) { document.querySelectorAll(`#view .row[data-id="${id}"]`).forEach(r => { r.classList.remove('away'); const t = r.querySelector('.tx > span'); if (t && !t.querySelector('.kept')) t.insertAdjacentHTML('afterbegin', icon('save', 'kept')); }); const k = $('#view .keep'); if (k) k.outerHTML = keeper(k.dataset.pin, idsHere().map(i => songs.get(i)).filter(Boolean)); },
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
const A = {
  back() { if (history.length > 1 && depth > 0) history.back(); else location.hash = parent[route().p] || 'home'; },
  add() { job ? toast('Still adding the last batch') : $('#pick').click(); }, adddir() { $('#pickdir').click(); }, stopjob() { if (job) job.stop = true; },
  play(e) { P.start(shown[e.l], +e.i); }, run(e) { P.start(idsHere(), e.shuffle ? -1 : 0, !!e.shuffle); },
  shuffleall() { P.start([...songs.keys()], -1, true); }, playfav() { P.start(smart('fav').map(s => s.id), 0); },
  toggle: P.toggle, skip: P.skip, prev: P.back, jump(e) { P.jump(+e.i); }, dequeue(e) { P.dropAt(+e.i); },
  shuffle() { P.setShuffle(!P.q.shuffle); }, repeat: P.cycleRepeat,
  open() { panel = 'cover'; $('#player').showModal(); full(); }, close() { $('#player').close(); },
  panel(e) { panel = panel === e.p ? 'cover' : e.p; full(); }, line(e) { touched = 0; P.seek(lines[+e.i].t); },
  async fav(e) { const s = songs.get(e.id); s.fav = s.fav ? 0 : Date.now(); await saveSong(s); $('#player [data-act=fav]')?.setAttribute('aria-pressed', !!s.fav); if ($('#sheet').open) closeSheet(); if (!$('#player').open) render(); else dirty = true; toast(s.fav ? 'Added to favourites' : 'Removed from favourites'); },
  lib(e) { set.libTab = e.t; saveSet(); render(false); },
  sort() { sheet(`<h2>Sort songs by</h2><div class="menu">${[['title', 'Title'], ['artist', 'Artist'], ['added', 'Recently added'], ['plays', 'Most played']].map(([k, t]) => item('sortby', t + (set.sort === k ? icon('check') : ''), `data-k="${k}"`)).join('')}</div><div class="menu">${item('select', 'Select several songs')}</div>`); },
  sortby(e) { set.sort = e.k; saveSet(); closeSheet(); render(false); },
  select() { closeSheet(); picked = new Set(); render(); }, unselect() { picked = null; render(); },
  pick(e, el) { const id = shown[e.l][+e.i], on = !picked.has(id); on ? picked.add(id) : picked.delete(id); el.setAttribute('aria-pressed', on); el.closest('.row').classList.toggle('sel', on); $('#bar').innerHTML = selectBar(); },
  seladd() { picked.size ? chooseList([...picked]) : toast('Choose some songs first'); },
  seldel() { const ids = [...picked]; ids.length ? ask(`Delete ${count(ids.length, 'song')}?`, delText('them'), 'Delete', () => { picked = null; return remove(ids); }) : toast('Choose some songs first'); },
  songmenu(e) {
    const s = songs.get(e.id), d = `data-id="${s.id}"`, inList = route().p === 'playlist' && !$('#player').open;
    sheet(`<div class="who">${img(s)}<span class="tx"><b>${esc(s.title)}</b><span>${esc(artistOf(s))}</span></span></div><div class="menu">${item('nextup', 'Play next', d)}${item('enqueue', 'Add to queue', d)}${item('tolist', 'Add to playlist…', d)}${item('fav', s.fav ? 'Remove from favourites' : 'Add to favourites', d)}</div>
      <div class="menu">${s.album ? item('goalbum', 'Go to album', d) : ''}${item('goartist', 'Go to artist', d)}${C.connected() ? item('keepsong', C.local.has(s.id) ? 'Remove from this device' : 'Keep on this device', d) : ''}${item('edit', 'Edit details and lyrics', d)}${item('export', 'Save a copy of the file', d)}</div><div class="menu">${inList ? item('unlist', 'Remove from this playlist', d) : ''}${item('del', C.connected() ? 'Delete everywhere' : 'Delete from Dhunn', d, 'bad')}</div>`);
  },
  nextup(e) { closeSheet(); P.playNext([e.id]); toast('Plays next'); }, enqueue(e) { closeSheet(); P.enqueue([e.id]); toast('Added to queue'); },
  tolist(e) { chooseList([e.id]); }, newwith() { sheet(nameForm('New playlist', '', 'Create'), async n => into(await makeList(n), pending)); },
  async intolist(e) { closeSheet(); await into(lists.get(e.id), pending); },
  goalbum(e) { leave('#album/' + enc(albumKey(songs.get(e.id)))); }, goartist(e) { leave('#artist/' + enc(plain(artistOf(songs.get(e.id))))); },
  edit(e) {
    const s = songs.get(e.id), f = (k, t, x = '') => `<label>${t}<input name="${k}" value="${esc(s[k] || '')}" autocomplete="off" ${x}></label>`;
    editing = s; newArt = null;
    sheet(`<h2>Edit details</h2><form data-form="edit"><button type="button" class="swap" data-act="pickart">${img(s, true)}<span>Change cover</span></button>${f('title', 'Title', 'required')}${f('artist', 'Artist')}${f('album', 'Album')}${f('albumArtist', 'Album artist')}<div class="two">${f('track', 'Track', 'inputmode="numeric"')}${f('year', 'Year', 'inputmode="numeric"')}</div><label>Lyrics<textarea name="lyrics" rows="6">${esc(s.lyrics)}</textarea></label><button class="go">Save</button></form>`);
  },
  pickart() { $('#pickimg').click(); },
  async export(e) { const s = songs.get(e.id), b = (await store.get('files', s.id)) || (await C.fetchSong(s)); closeSheet(); if (b) handOver(new File([b], s.file, { type: b.type })); },
  del(e) { const s = songs.get(e.id); ask(`Delete “${s.title}”?`, delText('it'), 'Delete', () => remove([s.id])); },
  async unlist(e) { const l = lists.get(route().a); l.ids = l.ids.filter(i => i !== e.id); await saveList(l); closeSheet(); render(); },
  newlist() { sheet(nameForm('New playlist', '', 'Create'), async n => { const l = await makeList(n); location.hash = 'playlist/' + l.id; }); },
  fill(e) { filler(lists.get(e.id)); }, fillpick(e, el) { const on = !chosen.has(e.id); on ? chosen.add(e.id) : chosen.delete(e.id); el.setAttribute('aria-pressed', on); el.closest('.row').classList.toggle('sel', on); $('[data-act=filldone]').textContent = chosen.size ? `Add ${chosen.size}` : 'Add'; },
  async filldone() { closeSheet(); if (chosen.size) await into(fillFor, [...chosen]); },
  listmenu() {
    const mine = route().p === 'playlist';
    sheet(`<div class="menu">${item('allnext', 'Play all next')}${item('allqueue', 'Add all to queue')}${mine ? '' : item('alllist', 'Add all to playlist…')}${item('select', 'Select several songs')}</div>${mine ? `<div class="menu">${item('reorder', 'Change order or remove songs')}${item('rename', 'Rename')}${item('dellist', 'Delete playlist', '', 'bad')}</div>` : ''}`);
  },
  allnext() { closeSheet(); P.playNext(idsHere()); toast('Plays next'); }, allqueue() { closeSheet(); P.enqueue(idsHere()); toast('Added to queue'); }, alllist() { chooseList(idsHere()); },
  reorder() { closeSheet(); reordering = !reordering; render(); },
  rename() { const l = lists.get(route().a); sheet(nameForm('Rename playlist', l.name, 'Save'), async n => { l.name = n; await saveList(l); render(); }); },
  dellist() { const l = lists.get(route().a); ask(`Delete “${l.name}”?`, 'The songs stay in your library.', 'Delete', async () => { await C.bury([l.id]); await store.write({}, { playlists: [l.id] }); lists.delete(l.id); C.soon(); location.hash = 'playlists'; }); },
  sleep() { sheet(`<h2>Stop the music</h2><div class="menu">${[15, 30, 45, 60, 90].map(m => item('sleepin', `In ${m} minutes`, `data-m="${m}"`)).join('')}${item('sleepin', 'At the end of this song', 'data-m="end"')}${P.sleep.at || P.sleep.end ? item('sleepin', 'Turn off timer', 'data-m="0"') : ''}</div>`); },
  sleepin(e) { closeSheet(); P.setSleep(e.m === 'end' ? 'end' : +e.m); toast(e.m === 'end' ? 'Stops after this song' : +e.m ? `Stops in ${e.m} minutes` : 'Timer off'); },
  theme(e) { set.theme = e.t; saveSet(); theme(); render(); },
  backup, restore() { $('#pickjson').click(); },
  wipe() { ask('Delete everything on this device?', `This removes ${count(songs.size, 'song')}, your playlists and play counts from this device. ${C.connected() ? 'Your online storage keeps its copy.' : 'It cannot be undone.'}`, 'Delete everything', async () => { P.stop(); await C.disconnect(); await store.wipe(); C.local.clear(); C.pins.clear(); for (const k in C.gone) delete C.gone[k]; songs.clear(); covers.clear(); lists.clear(); index(); location.hash = 'home'; render(); toast('Everything was deleted'); }); },
  only() { set.here = !set.here; saveSet(); render(false); },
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
    toast((await tidy([e.id])) ? 'Removed from this device. It still streams.' : wanted().has(e.id) ? 'It stays, because an album or playlist it belongs to is kept on this device' : 'It stays until it has been uploaded'); render();
  },
  cloud() {
    sheet(`<h2>Connect online storage</h2><p>Use a private bucket at Cloudflare R2, or another S3-compatible service. The setup guide that came with Dhunn has the steps.</p><form data-form="cloud"><button type="button" class="go alt" data-act="copypolicy">Copy the CORS policy for your bucket</button><label>Storage address, ending in the bucket name<input name="address" type="url" inputmode="url" placeholder="https://….r2.cloudflarestorage.com/my-music" required autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Access key ID<input name="id" required autocomplete="off" autocapitalize="off" spellcheck="false"></label><label>Secret access key<input name="secret" type="password" required autocomplete="off"></label><p id="cloudbad" class="bad" role="alert"></p><button class="go">Connect</button><p class="fine">The keys are saved on this device only.</p></form>`);
  },
  async copypolicy() { try { await navigator.clipboard.writeText(policy()); toast('Copied. Paste it under CORS policy in your bucket settings.'); } catch { sheet(`<h2>CORS policy</h2><textarea rows="14" readonly>${esc(policy())}</textarea>`); } },
  syncnow() { return C.now(); }, pausecloud() { C.pause(); toast('Paused after the current songs'); },
  freeup() { const n = [...songs.values()].filter(s => s.cloud && C.local.has(s.id)).length; n ? ask('Remove all downloads?', `${count(n, 'song')} will be removed from this device and stream from your online storage instead.`, 'Remove downloads', async () => { C.pins.clear(); [...songs.values()].filter(s => !s.cloud).forEach(s => C.pins.add('s:' + s.id)); await C.savePins(); await tidy([...songs.keys()]); render(); toast('Downloads removed'); }) : toast('No downloads to remove'); },
  unlink() {
    const away = [...songs.values()].filter(s => !C.local.has(s.id)).map(s => s.id);
    ask('Disconnect this device?', `Your online storage keeps everything. ${away.length ? `${count(away.length, 'song')} that ${away.length === 1 ? 'is' : 'are'} not on this device will disappear from it until you connect again.` : 'All your songs are on this device, so nothing disappears.'}`, 'Disconnect', async () => {
      await C.disconnect(); if (away.length) await remove(away, true);
      for (const s of songs.values()) s.cloud = 0; for (const c of covers.values()) c.up = 0;
      await store.write({ songs: [...songs.values()], covers: [...covers.values()] }); render(); toast('Disconnected');
    });
  },
  no: closeSheet, async yes() { const f = sheetDone; closeSheet(); await f?.(); },
  update() { hideToast(); waiting?.postMessage('update'); },
};
let editing = null, newArt = null, dirty = false, depth = 0;
function leave(h) { closeSheet(); $('#player').close(); location.hash = h; }

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el) { const r = A[el.dataset.act]?.(el.dataset, el); r?.catch?.(err => { console.error(err); toast(err?.name === 'QuotaExceededError' ? 'The phone is out of storage' : 'That did not work. Try again.'); }); return; }
  if (e.target.id === 'sheet') closeSheet();
});
document.addEventListener('submit', async e => {
  const f = e.target; e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'name') { const n = v.n.trim(), fn = sheetDone; if (!n) return; closeSheet(); await fn(n); }
  if (f.dataset.form === 'cloud') {
    const b = f.querySelector('.go:not(.alt)'), err = $('#cloudbad'); b.disabled = true; b.textContent = 'Checking…'; err.textContent = '';
    try { await C.connect(C.parseAddress(v.address, v.id, v.secret)); closeSheet(); render(); toast('Connected'); await C.now(); render(); } catch (x) { err.textContent = x.message; }
    b.disabled = false; b.textContent = 'Connect';
  }
  if (f.dataset.form === 'edit') {
    const s = editing; for (const k of ['title', 'artist', 'album', 'albumArtist', 'lyrics']) s[k] = v[k].trim();
    s.track = parseInt(v.track, 10) || 0; s.year = parseInt(v.year, 10) || 0;
    if (newArt) s.cover = newArt;
    if (newArt && C.connected()) await C.coverUp(newArt);
    await saveSong(s); closeSheet(); index(); render(); mini(); if (P.current()?.id === s.id) P.media(); if ($('#player').open) full(); toast('Saved');
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { query = e.target.value; shown = {}; $('#view').innerHTML = libraryBody(); $('#view').scrollTop = 0; }
  if (e.target.id === 'fq') fillRows(e.target.value);
});
document.addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) { if (e.key === 'Enter' && e.target.type === 'search') e.target.blur(); return; }
  if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); P.toggle(); }
});
const picker = (id, fn) => $(id).addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await fn(f); });
picker('#pick', addFiles); picker('#pickdir', addFiles); picker('#pickjson', f => restoreFrom(f[0]));
picker('#pickimg', async ([f]) => { newArt = await makeCover({ mime: f.type, data: new Uint8Array(await f.arrayBuffer()) }); if (newArt) $('.swap img').src = art({ cover: newArt }, true); else toast('That picture could not be read'); });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer?.files.length) addFiles(e.dataTransfer.files); });
addEventListener('hashchange', () => { depth++; render(); });
$('#player').addEventListener('close', () => { if (dirty) { dirty = false; render(); } });
$('#player').addEventListener('scroll', () => { touched = Date.now(); }, true);
for (const ev of ['touchmove', 'wheel']) $('#player').addEventListener(ev, () => { touched = Date.now(); }, { passive: true });

// Drag a row by its handle (queue and playlists).
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('[data-grip]'); if (!g) return;
  e.preventDefault(); const row = g.closest('.row'), box = row.parentNode, sc = box.closest('.stage,#view'); let y0 = e.clientY;
  g.setPointerCapture(e.pointerId); row.classList.add('drag');
  const move = ev => {
    const r = sc.getBoundingClientRect(); if (ev.clientY < r.top + 50) { sc.scrollTop -= 10; } else if (ev.clientY > r.bottom - 50) sc.scrollTop += 10;
    for (let n = row.previousElementSibling; n && ev.clientY < mid(n); n = row.previousElementSibling) { y0 -= n.offsetHeight; box.insertBefore(row, n); }
    for (let n = row.nextElementSibling; n && ev.clientY > mid(n); n = row.nextElementSibling) { y0 += n.offsetHeight; box.insertBefore(n, row); }
    row.style.transform = `translateY(${ev.clientY - y0}px)`;
  };
  const mid = n => { const r = n.getBoundingClientRect(); return r.top + r.height / 2; };
  const up = async () => {
    g.removeEventListener('pointermove', move); row.classList.remove('drag'); row.style.transform = '';
    const ids = [...box.children].map(r => r.dataset.id);
    if (box.dataset.list === 'queue') { const { q } = P; P.reorder([...q.ids.slice(0, q.i + 1), ...ids, ...q.ids.slice(q.i + 1 + ids.length)], q.i); }
    else { const l = lists.get(route().a); l.ids = ids; await saveList(l); render(); }
  };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', up, { once: true }); g.addEventListener('pointercancel', up, { once: true });
});
// Pull the player down to close it.
$('#player').addEventListener('pointerdown', e => {
  if (!e.target.closest('[data-drag]') || e.target.closest('button')) return;
  const d = $('#player'), y0 = e.clientY; let dy = 0;
  const move = ev => { dy = Math.max(0, ev.clientY - y0); d.style.transform = `translateY(${dy}px)`; };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); d.style.transform = ''; if (dy > 110) d.close(); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

/* ---------- start ---------- */
function theme() {
  const r = document.documentElement; set.theme === 'auto' ? r.removeAttribute('data-theme') : r.setAttribute('data-theme', set.theme);
  const dark = set.theme === 'dark' || (set.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  $('meta[name=theme-color]').content = dark ? '#0d2b30' : '#e6f0ee';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);

let waiting = null;
async function worker() {
  if (!('serviceWorker' in navigator)) return;
  let wasControlled = !!navigator.serviceWorker.controller, done = false;
  const offer = w => { waiting = w; toast('A new version of Dhunn is ready', 'update', 'Update'); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (wasControlled && !done) { done = true; location.reload(); } wasControlled = true; });
  const r = await navigator.serviceWorker.register('sw.js');
  if (r.waiting && navigator.serviceWorker.controller) offer(r.waiting);
  r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
}

try {
  await store.open();
  const [a, b, c, d] = await Promise.all([store.all('songs'), store.all('covers'), store.all('playlists'), store.get('kv', 'settings')]);
  a.forEach(s => songs.set(s.id, s)); b.forEach(x => covers.set(x.id, x)); c.forEach(x => lists.set(x.id, x)); Object.assign(set, d);
  theme(); index(); await C.init(hooks);
  for (const ev of ['online', 'offline']) addEventListener(ev, () => { if (!picked && !reordering && document.activeElement?.id !== 'q') render(); P.prepareNext(); if (ev === 'online') C.soon(1500); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - C.status.at > 600000) C.soon(500); });
  const source = async id => { const b = C.local.has(id) && await store.get('files', id); return b ? URL.createObjectURL(b) : ready(id) ? C.link(id) : null; };
  P.init(songs, onPlayer, { source, ready, ahead: id => C.fetchSong(songs.get(id)), cover: async s => {
    const x = covers.get(s.cover); if (!x) return new URL('icons/icon-512.png', location.href).href;
    return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(null); f.readAsDataURL(x.full); });
  } });
  render(); await P.restore(); mini(); C.soon(800);
} catch (e) {
  console.error(e);
  $('#view').innerHTML = blank('Dhunn could not open its library', 'Close any other Dhunn windows and open the app again. Private browsing blocks storage, so use a normal window.');
}
worker().catch(() => {});
