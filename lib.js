// Library helpers: splitting credits into people, and grouping songs into albums, artists,
// composers, decades and genres. Pure functions, no storage or UI.

export const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export const order = (a, b) => collator.compare(a || '', b || '');

// "Kishore Kumar & Lata Mangeshkar", "A, B feat. C" → ["Kishore Kumar", "Lata Mangeshkar"]
// Hyphenated duos such as "Laxmikant-Pyarelal" or "Shankar-Jaikishan" stay one name.
export function names(s) {
  if (!s) return [];
  const out = [], seen = new Set();
  for (const part of s.split(/\s*(?:[,;&/|\u3001]|\s(?:feat\.?|ft\.?|featuring|with|x)\s)\s*/i)) {
    const n = part.trim();
    if (n && !seen.has(plain(n))) { seen.add(plain(n)); out.push(n); }
  }
  return out;
}

export const artistOf = s => s.artist || 'Unknown artist';
export const artistsOf = s => (s.artist ? names(s.artist) : ['Unknown artist']);
export const composersOf = s => names(s.composer);
export const genresOf = s => names(s.genre);
export const decadeOf = y => (y >= 1900 && y < 2100 ? Math.floor(y / 10) * 10 : 0);
export const decadeName = d => `${d}s`;
export const albumKey = s => plain(s.album) + '|' + plain(s.albumArtist);
export const total = list => list.reduce((n, s) => n + (s.dur || 0), 0);

function group(map, key, name, s) {
  let g = map.get(key);
  if (!g) map.set(key, g = { key, name, songs: [], cover: '', added: 0, plays: 0, year: 0 });
  g.songs.push(s);
  g.cover ||= s.cover;
  g.added = Math.max(g.added, s.added || 0);
  g.plays += s.plays || 0;
  if (s.year && (!g.year || s.year < g.year)) g.year = s.year;
  return g;
}

// Builds every grouping in one pass over the songs.
export function buildIndex(songs) {
  const albums = new Map(), artists = new Map(), composers = new Map(), decades = new Map(), genres = new Map();
  for (const s of songs) {
    if (s.album) group(albums, albumKey(s), s.album, s);
    for (const n of artistsOf(s)) if (!/^(various( artists)?|va|unknown artist)$/i.test(n.trim())) group(artists, plain(n), n, s);
    for (const n of composersOf(s)) group(composers, plain(n), n, s);
    for (const n of genresOf(s)) group(genres, plain(n), n, s);
    const d = decadeOf(s.year);
    if (d) group(decades, String(d), decadeName(d), s);
  }
  for (const a of albums.values()) {
    a.songs.sort((x, y) => (x.disc || 1) - (y.disc || 1) || (x.track || 0) - (y.track || 0) || order(x.title, y.title));
    const by = a.songs.find(s => s.albumArtist)?.albumArtist;
    if (by) a.artist = by;
    else {
      const all = new Set(a.songs.map(artistOf));
      a.artist = all.size > 1 ? 'Various artists' : [...all][0];
    }
    a.cover = a.songs.find(s => s.cover)?.cover || '';
  }
  // The most played song's cover represents a person or decade.
  for (const m of [artists, composers, decades, genres]) for (const g of m.values()) {
    g.songs.sort((x, y) => (y.plays || 0) - (x.plays || 0) || order(x.title, y.title));
    g.cover = g.songs.find(s => s.cover)?.cover || '';
  }
  return { albums, artists, composers, decades, genres };
}

// First letter for the A–Z index. Digits and symbols go under #.
export function initial(s) {
  const c = plain(s).replace(/^(the|a|an)\s+/, '')[0] || '#';
  return /[a-z]/.test(c) ? c.toUpperCase() : /[\u0900-\u097f]/.test(c) ? 'अ' : /[\u0a80-\u0aff]/.test(c) ? 'અ' : '#';
}

export const clock = s => {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
export const span = s => {
  const m = Math.round((s || 0) / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};
export const count = (n, word, plural = word + 's') => `${n.toLocaleString()} ${n === 1 ? word : plural}`;
export const size = b => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(b ? 1 : 0, Math.round(b / 1e6)) + ' MB');
