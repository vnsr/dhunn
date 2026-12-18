// Playback engine: one <audio> element, a queue, and the phone's lock-screen controls.
// Audio is played straight from the element (no Web Audio), so it keeps going when the screen locks.
import * as store from './store.js';

export const audio = new Audio();
audio.preload = 'auto';
audio.setAttribute('x-webkit-airplay', 'allow');
audio.hidden = true;
document.body.append(audio);
// ctx: where the queue came from, shown as "Playing from …" ({ name, href })
export const q = { ids: [], i: -1, base: null, shuffle: false, repeat: 'off', ctx: null };
export const sleep = { at: 0, end: false };

let lib = new Map(), emit = () => {}, coverFor = async () => null, source = async () => null, ready = () => true, ahead = async () => null, order = ids => ids;
let cur = { id: null, url: null }, next = { id: null, url: null };
let token = 0, heard = 0, counted = false, lastT = 0, startAt = 0, retried = null, unlocked = false, saved = 0, fails = 0, artFor = null, artUrl = null;

// 0.05 s of silence. Playing it inside the tap lets iPhone start the real song once it has been read from storage.
const SILENCE = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';

export const current = () => lib.get(q.ids[q.i]) || null;
export const isPlaying = () => !audio.paused && !!cur.url && audio.src === cur.url;
export const duration = () => (audio.src === cur.url && Number.isFinite(audio.duration) && audio.duration) || current()?.dur || 0;
export const position = () => (audio.src === cur.url ? startAt || audio.currentTime : startAt);

// source(id) → link to play; ready(id) → can it play right now; ahead(id) → the whole file, fetched early for streamed songs;
// order(ids) → shuffled ids
export function init(songs, onEvent, o) { lib = songs; emit = onEvent; coverFor = o.cover; source = o.source; ready = o.ready; ahead = o.ahead; order = o.order || order; }

function unlock() {
  if (unlocked) return;
  unlocked = true;
  if (audio.src && audio.src === cur.url) return;
  audio.src = SILENCE;
  audio.play().catch(() => {});
}


// Reports listening time since the last report, for the listening log.
let logged = 0;
export function flush() {
  const song = lib.get(cur.id), s = heard - logged;
  if (song && s >= 3) emit('listened', song, Math.round(s));
  logged = heard;
}

async function load(autoplay, at = 0) {
  flush();
  const song = current(), t = ++token;
  if (!song) return stop();
  heard = 0; logged = 0; counted = false; lastT = at; startAt = at;
  emit('song');
  if (next.id === song.id && next.url) { swap(next); next = { id: null, url: null }; }
  else {
    const url = await source(song.id).catch(() => null);
    if (t !== token) { if (url) URL.revokeObjectURL(url); return; }
    if (!url) return giveUp(song);
    swap({ id: song.id, url });
  }
  if (autoplay) play();
  media(); save(); prepareNext();
}
function swap(n) {
  const old = cur.url;
  cur = n; audio.src = n.url;
  if (old && old !== n.url) setTimeout(() => URL.revokeObjectURL(old), 2000);
}

export async function prepareNext() {
  const j = nextIndex(), id = j < 0 ? null : q.ids[j];
  if (id === next.id) return;
  const old = next.url; next = { id, url: null };
  if (old) URL.revokeObjectURL(old);
  if (!id) return;
  const url = await source(id).catch(() => null);
  if (next.id !== id || next.url) { if (url) URL.revokeObjectURL(url); return; }
  next.url = url;
  // Fetch a streamed song in full while this one plays, so the change-over survives a patch without reception.
  if (url?.startsWith('http')) setTimeout(async () => {
    if (next.id !== id || !isPlaying()) return;
    const b = await ahead(id).catch(() => null);
    if (b && next.id === id) next.url = URL.createObjectURL(b);
  }, 6000);
}

function nextIndex() {
  const n = q.ids.length;
  for (let k = 1; k <= n; k++) {
    const j = q.i + k;
    if (j >= n && q.repeat !== 'all') return -1;
    if (ready(q.ids[j % n])) return j % n;
  }
  return -1;
}

export function play() {
  if (!cur.url) { if (current()) { unlock(); load(true, startAt); } return; }
  unlocked = true;
  audio.play().catch(e => {
    // Decoding errors arrive through the 'error' event instead.
    if (e.name === 'AbortError' || e.name === 'NotAllowedError' || audio.error) return emit('state');
    reload(true);
  });
}
export const pause = () => audio.pause();
export const toggle = () => (isPlaying() ? pause() : play());

// Phones sometimes drop a file handle after a long pause. Read it again and carry on from the same spot.
function reload(run) {
  const song = current();
  if (!song) return;
  if (retried === song.id) return giveUp(song);
  retried = song.id;
  const at = position();
  const old = cur.url; cur = { id: null, url: null };
  if (old) URL.revokeObjectURL(old);
  if (next.id === song.id) { next = { id: null, url: null }; }
  load(run, at);
}
// The file is unreadable: say so and move on, but don't race through a whole broken queue.
function giveUp(song) {
  emit('broken', song);
  if (nextIndex() >= 0 && ++fails < 5) skip(); else { audio.pause(); emit('state'); }
}

export function start(ids, i = 0, shuffle = q.shuffle, ctx = null) {
  if (!ids.length) return;
  unlock();
  q.shuffle = shuffle; q.ctx = ctx;
  if (shuffle) {
    q.base = [...ids];
    const first = i < 0 ? order(ids)[0] : ids[i];
    q.ids = [first, ...order(ids.filter(x => x !== first))]; q.i = 0;
  } else { q.base = null; q.ids = [...ids]; q.i = Math.max(0, i); }
  retried = null;
  load(true);
}
export function jump(i) { unlock(); q.i = i; retried = null; load(true); }
export function skip() {
  const j = nextIndex();
  retried = null;
  if (j < 0) { audio.pause(); seek(0); return; }
  q.i = j; load(true);
}
export function back() {
  if (position() > 4 || q.i <= 0) { seek(0); return; }
  q.i--; retried = null; load(true);
}
export function seek(s) {
  const d = duration(); s = Math.max(0, Math.min(s, d ? d - 0.25 : s));
  if (audio.readyState >= 1 && audio.src === cur.url) { audio.currentTime = s; startAt = 0; } else startAt = s;
  lastT = s; pos(); emit('time'); save();
}

export function setShuffle(on) {
  const id = q.ids[q.i]; q.shuffle = on;
  if (id) {
    if (on) { q.base = [...q.ids]; q.ids = [id, ...order(q.ids.filter((_, k) => k !== q.i))]; q.i = 0; }
    else if (q.base) { q.ids = q.base; q.base = null; q.i = Math.max(0, q.ids.indexOf(id)); }
  }
  changed();
}
export function cycleRepeat() { q.repeat = { off: 'all', all: 'one', one: 'off' }[q.repeat]; changed(); }
export function changed() { save(); prepareNext(); emit('queue'); }

export function playNext(ids) {
  if (q.i < 0) return start(ids, 0, false);
  q.ids.splice(q.i + 1, 0, ...ids); q.base?.push(...ids); changed();
}
export function enqueue(ids) {
  if (q.i < 0) return start(ids, 0, false);
  q.ids.push(...ids); q.base?.push(...ids); changed();
}
export function dropAt(i) {
  if (i === q.i) return;
  const [id] = q.ids.splice(i, 1);
  if (q.base) { const k = q.base.lastIndexOf(id); if (k >= 0) q.base.splice(k, 1); }
  if (i < q.i) q.i--;
  changed();
}
export function reorder(ids, i) { q.ids = ids; q.i = i; changed(); }
export function clearUpcoming() {
  const keep = new Set(q.ids.slice(0, q.i + 1));
  q.ids = q.ids.slice(0, q.i + 1);
  if (q.base) q.base = q.base.filter(x => keep.has(x));
  changed();
}

// Called after songs are deleted from the library.
export function forget(gone) {
  const playing = q.ids[q.i], was = gone.has(playing), run = isPlaying();
  const before = q.ids.slice(0, Math.max(0, q.i)).filter(x => !gone.has(x)).length;
  q.ids = q.ids.filter(x => !gone.has(x));
  if (q.base) q.base = q.base.filter(x => !gone.has(x));
  q.i = q.ids.length ? Math.min(before, q.ids.length - 1) : -1;
  if (!was) return changed();
  audio.pause();
  if (q.i < 0) stop(); else load(run);
}
export function stop() {
  flush();
  token++; audio.pause(); audio.removeAttribute('src'); audio.load();
  for (const x of [cur, next]) if (x.url) URL.revokeObjectURL(x.url);
  cur = { id: null, url: null }; next = { id: null, url: null };
  q.ids = []; q.base = null; q.i = -1; q.ctx = null; startAt = 0;
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  save(); emit('song');
}

export function setSleep(min) {
  sleep.end = min === 'end'; sleep.at = typeof min === 'number' && min ? Date.now() + min * 60000 : 0;
  emit('state');
}

audio.addEventListener('loadedmetadata', () => {
  if (audio.src !== cur.url) return;
  if (startAt) { audio.currentTime = startAt; startAt = 0; }
  pos(); emit('time');
});
audio.addEventListener('timeupdate', () => {
  if (audio.src !== cur.url || startAt) return;
  const t = audio.currentTime, d = t - lastT; lastT = t;
  if (d > 0 && d < 2) heard += d;
  if (!counted && heard > Math.min(30, (duration() || 60) / 2)) { counted = true; emit('heard', current()); }
  if (heard > 1) { retried = null; fails = 0; }
  if (sleep.at && Date.now() >= sleep.at) { sleep.at = 0; audio.pause(); emit('state'); }
  if (Date.now() - saved > 5000) save();
  emit('time');
});
audio.addEventListener('ended', () => {
  if (audio.src !== cur.url) return;
  flush();
  if (sleep.end) {
    sleep.end = false;
    const j = nextIndex();
    if (j >= 0) { q.i = j; load(false); } else seek(0);
    return emit('state');
  }
  if (q.repeat === 'one') { heard = 0; counted = false; audio.currentTime = 0; return play(); }
  skip();
});
for (const ev of ['play', 'pause', 'playing']) audio.addEventListener(ev, () => {
  if (audio.src !== cur.url) return;
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
  if (ev === 'pause') { save(); flush(); }
  pos(); emit('state');
});
audio.addEventListener('error', () => { if (cur.url && audio.src === cur.url) reload(!audio.paused); });

function save() {
  saved = Date.now();
  store.setKv('queue', { ids: q.ids, i: q.i, base: q.base, shuffle: q.shuffle, repeat: q.repeat, ctx: q.ctx, pos: position() }).catch(() => {});
}
addEventListener('pagehide', () => { save(); flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); flush(); } });

export async function restore() {
  const s = await store.get('kv', 'queue');
  if (!s) return;
  const id = s.ids[s.i], ok = x => lib.has(x);
  const before = s.ids.slice(0, Math.max(0, s.i)).filter(ok).length;
  Object.assign(q, { ids: s.ids.filter(ok), base: s.base?.filter(ok) || null, shuffle: s.shuffle, repeat: s.repeat, ctx: s.ctx || null });
  q.i = q.ids.length ? Math.min(before, q.ids.length - 1) : -1;
  if (q.i >= 0) await load(false, ok(id) ? s.pos || 0 : 0);
}

function pos() {
  try {
    const d = duration();
    if (d) navigator.mediaSession.setPositionState({ duration: d, playbackRate: 1, position: Math.min(position(), d) });
  } catch { /* not supported */ }
}
export async function media() {
  if (!('mediaSession' in navigator)) return;
  const s = current(); if (!s) return;
  const set = art => {
    navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artist, album: s.album, artwork: art ? [{ src: art, sizes: '600x600', type: 'image/jpeg' }] : [] });
  };
  const key = s.cover || s.id;
  if (artFor === key) return set(artUrl);
  set(null);
  const url = await coverFor(s).catch(() => null);
  if (current()?.id !== s.id) return;
  artFor = key; artUrl = url; set(url);
}
if ('mediaSession' in navigator) {
  const on = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* not supported */ } };
  on('play', play); on('pause', pause); on('nexttrack', skip); on('previoustrack', back);
  on('seekto', e => seek(e.seekTime));
}
if ('audioSession' in navigator) try { navigator.audioSession.type = 'playback'; } catch { /* not supported */ }

// AirPlay and other outputs (Safari only).
export let outputs = false;
audio.addEventListener('webkitplaybacktargetavailabilitychanged', e => { outputs = e.availability === 'available'; emit('outputs'); });
export const chooseOutput = () => audio.webkitShowPlaybackTargetPicker?.();
