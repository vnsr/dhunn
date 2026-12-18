// Mixes made from your own library: song radio, decade and artist mixes, and a shuffle that
// keeps the same singer from playing twice in a row. Pure functions.
import { artistsOf, composersOf, genresOf, decadeOf, plain } from './lib.js';

export function hash(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Random order, but avoids the same lead artist within two songs when the library allows it.
export function spread(ids, leadOf, rand = Math.random) {
  const pool = shuffle(ids, rand), out = [];
  while (pool.length) {
    const recent = out.slice(-2).map(leadOf);
    let k = 0;
    for (let j = 0; j < Math.min(pool.length, 30); j++) if (!recent.includes(leadOf(pool[j]))) { k = j; break; }
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

const people = s => new Set([...artistsOf(s), ...composersOf(s)].map(plain));

// Songs that go well with the seeds: shared singers and composers weigh most, then era, genre,
// playlists the songs share, and how much each is played. Some randomness keeps it fresh.
export function radio(seeds, all, { n = 60, lists = [], rand = Math.random } = {}) {
  if (!seeds.length) return [];
  const seedIds = new Set(seeds.map(s => s.id));
  const who = new Map(), genres = new Set(), albums = new Set(), years = [];
  for (const s of seeds) {
    for (const p of artistsOf(s)) who.set(plain(p), (who.get(plain(p)) || 0) + 1.6);
    for (const p of composersOf(s)) who.set(plain(p), (who.get(plain(p)) || 0) + 1.4);
    genresOf(s).forEach(g => genres.add(plain(g)));
    if (s.album) albums.add(plain(s.album));
    if (s.year) years.push(s.year);
  }
  const year = years.length ? years.reduce((a, b) => a + b, 0) / years.length : 0;
  const together = new Map();
  for (const l of lists) {
    if (!l.ids.some(i => seedIds.has(i))) continue;
    for (const i of l.ids) together.set(i, (together.get(i) || 0) + 1);
  }
  const scored = [];
  for (const s of all) {
    if (seedIds.has(s.id)) continue;
    let v = 0;
    for (const p of people(s)) v += Math.min(3, (who.get(p) || 0) * 1.4);
    if (year && s.year) v += 2.2 * Math.max(0, 1 - Math.abs(s.year - year) / 9);
    if (genresOf(s).some(g => genres.has(plain(g)))) v += 1;
    if (s.album && albums.has(plain(s.album))) v += 0.6;
    v += Math.min(2, (together.get(s.id) || 0) * 0.8);
    v += Math.log1p(s.plays || 0) * 0.35 + (s.fav ? 0.8 : 0);
    if (v <= 0.4) continue;
    scored.push([v + rand() * 1.6, s.id]);
  }
  scored.sort((a, b) => b[0] - a[0]);
  const picked = scored.slice(0, n).map(x => x[1]);
  // Sparse tags give few matches: fill up from the rest, favouring loved and often played songs.
  if (picked.length < n) {
    const have = new Set([...seedIds, ...picked]);
    const rest = all.filter(s => !have.has(s.id)).map(s => [rand() + (s.fav ? 0.6 : 0) + Math.min(0.6, (s.plays || 0) * 0.06), s.id]).sort((a, b) => b[0] - a[0]);
    picked.push(...rest.slice(0, n - picked.length).map(x => x[1]));
  }
  return [...seeds.map(s => s.id), ...picked];
}

const DAY = 864e5;
const today = () => new Date().toISOString().slice(0, 10);

// The mixes shown on Home. Each mix is rebuilt once a day, so it stays the same while you browse.
export function mixes(all, index, { lists = [], played = new Map() } = {}) {
  const out = [], seed = k => random(hash(k + today()));
  const now = Date.now();

  for (const d of [...index.decades.values()].sort((a, b) => a.key - b.key)) {
    if (d.songs.length < 5) continue;
    out.push({ key: 'decade:' + d.key, kind: 'decade', name: `${d.name} mix`, label: `’${String(d.key).slice(2)}s`, songs: d.songs, cover: d.cover,
      build: () => spread(shuffle(d.songs, seed(d.key)).slice(0, 80), leadArtist, seed('s' + d.key)).map(s => s.id) });
  }
  const people = [...index.artists.values()].filter(a => a.songs.length >= 4 && a.key !== 'unknown artist')
    .sort((a, b) => b.plays - a.plays || b.songs.length - a.songs.length).slice(0, 6);
  for (const a of people) {
    out.push({ key: 'artist:' + a.key, kind: 'artist', name: `${a.name} mix`, songs: a.songs, cover: a.cover,
      build: () => radio(shuffle(a.songs, seed(a.key)).slice(0, 6), all, { n: 40, lists, rand: seed('r' + a.key) }) });
  }
  const recent = all.filter(s => (played.get(s.id) || 0) > 0 && s.last > now - 30 * DAY)
    .sort((a, b) => (played.get(b.id) || 0) - (played.get(a.id) || 0)).slice(0, 50);
  if (recent.length >= 5) out.push({ key: 'repeat', kind: 'repeat', name: 'On repeat', songs: recent, cover: recent[0].cover, build: () => recent.map(s => s.id) });
  const lost = all.filter(s => (s.plays || 0) >= 3 && (s.last || 0) < now - 60 * DAY).sort((a, b) => b.plays - a.plays).slice(0, 50);
  if (lost.length >= 5) out.push({ key: 'lost', kind: 'lost', name: 'Forgotten favourites', songs: lost, cover: lost[0].cover, build: () => shuffle(lost, seed('lost')).map(s => s.id) });
  return out;
}
export function leadArtist(s) { return plain(artistsOf(s)[0] || ''); }
export { decadeOf };
