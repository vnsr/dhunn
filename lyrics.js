// Synced lyrics from LRCLIB (lrclib.net), a free and open lyrics database. Only the song title,
// artist, album and length are sent, and only when lyrics are looked up.
import { likeness } from './search.js';
import { names } from './lib.js';

const API = 'https://lrclib.net/api';
let gate = 0, pause = 0;

async function call(path, params) {
  const wait = Math.max(gate, pause) - Date.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  gate = Date.now() + 1500; // stays well below the service's request limit
  const url = `${API}/${path}?${new URLSearchParams(params)}`;
  const client = `Dhunn/${self.DHUNN_VERSION || '2'} (${location.origin}${location.pathname})`;
  let r;
  try { r = await fetch(url, { headers: { 'Lrclib-Client': client }, referrerPolicy: 'no-referrer' }); }
  catch { r = await fetch(url, { referrerPolicy: 'no-referrer' }); }
  if (r.status === 429) {
    pause = Date.now() + 1000 * (parseInt(r.headers.get('retry-after'), 10) || 60);
    throw new Error('The lyrics service is busy. Try again in a minute.');
  }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`The lyrics service reported an error (${r.status}).`);
  return r.json();
}

const pick = j => (j && (j.syncedLyrics || j.plainLyrics) ? { text: j.syncedLyrics || j.plainLyrics, synced: !!j.syncedLyrics } : j?.instrumental ? { text: '', instrumental: true } : null);
const clean = t => (t || '').replace(/\s*[([](?:from|feat|ft|remaster|remastered|version|live|original)[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(?:remaster|from|live|version).*$/i, '').trim();

// → { text, synced } | { instrumental: true } | null when nothing was found
export async function find(song) {
  if (!navigator.onLine) throw new Error('No internet connection.');
  const artist = names(song.artist)[0] || '', title = clean(song.title);
  const p = { track_name: title, artist_name: artist };
  if (song.album) p.album_name = song.album;
  if (song.dur) p.duration = Math.round(song.dur);
  const hit = pick(await call('get', p));
  if (hit) return hit;
  const list = await call('search', { track_name: title, ...(artist ? { artist_name: artist } : {}) }) || [];
  let best = null, top = 0;
  for (const j of list) {
    if (!j.syncedLyrics && !j.plainLyrics) continue;
    const near = !song.dur || !j.duration || Math.abs(j.duration - song.dur) <= 4;
    const s = likeness(title, j.trackName) * 0.7 + (artist ? likeness(artist, j.artistName) : 0.5) * 0.3 + (near ? 0.15 : -0.3) + (j.syncedLyrics ? 0.05 : 0);
    if (s > top) { top = s; best = j; }
  }
  return top >= 0.75 ? pick(best) : null;
}
