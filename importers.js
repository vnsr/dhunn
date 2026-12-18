// Brings playlists over from Spotify and other players: Spotify's own data download
// (Playlist1.json, YourLibrary.json), Exportify CSV files, and M3U playlists. Each track is
// matched against your library by title, artist and album, so spelling differences still match.
import { keys, likeness } from './search.js';
import { names } from './lib.js';

const clean = t => (t || '')
  .replace(/\s*[([](?:from|feat\.?|ft\.?|with|remaster(?:ed)?|\d{4} remaster|version|live|original|mono|stereo|film version)[^)\]]*[)\]]/gi, '')
  .replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|from|live|version|mono|stereo|single|radio edit).*$/i, '')
  .trim();

function csvRows(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(Boolean));
}

// file name + text → [{ name, tracks: [{ title, artist, album, file }] }]
export function parse(name, text) {
  const base = name.replace(/\.[^.]+$/, '');
  if (/\.json$/i.test(name)) {
    const j = JSON.parse(text), out = [];
    for (const p of j.playlists || []) {
      const tracks = (p.items || []).map(it => it.track && { title: it.track.trackName, artist: it.track.artistName, album: it.track.albumName }).filter(t => t?.title);
      if (tracks.length) out.push({ name: p.name || 'Imported playlist', tracks });
    }
    if (Array.isArray(j.tracks)) {
      const tracks = j.tracks.map(t => ({ title: t.track || t.trackName, artist: t.artist || t.artistName, album: t.album || t.albumName })).filter(t => t.title);
      if (tracks.length) out.push({ name: 'Liked on Spotify', tracks });
    }
    return out;
  }
  if (/\.csv$/i.test(name)) {
    const [head, ...rows] = csvRows(text.replace(/^\ufeff/, ''));
    const col = re => head.findIndex(h => re.test(h.trim()));
    const t = col(/^(track name|name|title|song)$/i), a = col(/^(artist name\(s\)|artist names?|artists?)$/i), b = col(/^(album name|album)$/i);
    if (t < 0) throw new Error(`${name} has no column for the song title.`);
    return [{ name: base, tracks: rows.map(r => ({ title: r[t], artist: a >= 0 ? r[a] : '', album: b >= 0 ? r[b] : '' })).filter(x => x.title) }];
  }
  if (/\.m3u8?$/i.test(name)) {
    const tracks = []; let info = null;
    for (const raw of text.split(/\r?\n/)) {
      const l = raw.trim();
      if (!l) continue;
      if (l.startsWith('#EXTINF')) { const m = /,(.*)$/.exec(l); info = m ? m[1] : null; continue; }
      if (l.startsWith('#')) continue;
      const file = decodeURIComponent(l.split(/[\\/]/).pop() || '');
      const [artist, ...rest] = (info || '').split(' - ');
      tracks.push(rest.length ? { title: rest.join(' - '), artist, file } : { title: info || file.replace(/\.[^.]+$/, ''), artist: '', file });
      info = null;
    }
    return tracks.length ? [{ name: base, tracks }] : [];
  }
  throw new Error(`${name} is not a playlist file Dhunn can read.`);
}

// Matches tracks to songs. Returns { ids, missing } with missing as "Artist – Title" lines.
export function match(tracks, songs) {
  const byFile = new Map(songs.map(s => [s.file?.toLowerCase(), s]));
  const grams = new Map(), prepared = songs.map(s => ({ s, t: keys(clean(s.title)).join(' ') }));
  prepared.forEach((p, i) => { for (const g of trigrams(p.t)) { let set = grams.get(g); if (!set) grams.set(g, set = []); set.push(i); } });
  const ids = [], missing = [];
  for (const tr of tracks) {
    let found = tr.file && byFile.get(tr.file.toLowerCase());
    if (!found) {
      const t = keys(clean(tr.title)).join(' '), tg = trigrams(t), hits = new Map();
      for (const g of tg) for (const i of grams.get(g) || []) hits.set(i, (hits.get(i) || 0) + 1);
      let best = 0;
      for (const [i, n] of hits) {
        if (n < tg.size * 0.3) continue;
        const { s } = prepared[i];
        const title = likeness(clean(tr.title), clean(s.title));
        if (title < 0.6) continue;
        const who = tr.artist && s.artist ? Math.max(...names(tr.artist).map(a => Math.max(...names(s.artist).map(b => likeness(a, b))))) : 0.5;
        const alb = tr.album && s.album ? likeness(clean(tr.album), clean(s.album)) : 0.5;
        const v = title * 0.62 + who * 0.3 + alb * 0.08;
        if (v > best) { best = v; found = s; }
      }
      if (best < 0.74) found = null;
    }
    if (found) ids.push(found.id); else missing.push(tr.artist ? `${tr.artist} – ${tr.title}` : tr.title);
  }
  return { ids: [...new Set(ids)], missing };
}

function trigrams(s) {
  const t = ` ${s} `, out = new Set();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
}
