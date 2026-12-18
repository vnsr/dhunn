// Reads title, artist, album, cover art and lyrics out of audio files.
// Supports ID3v1/v2 (MP3, WAV, AIFF), MP4/M4A, FLAC, Ogg Vorbis and Opus.

const latin = new TextDecoder('windows-1252');
const utf8 = new TextDecoder('utf-8');
const utf8Strict = new TextDecoder('utf-8', { fatal: true });
const ascii = (b, o, n) => { let s = ''; for (let i = 0; i < n && o + i < b.length; i++) s += String.fromCharCode(b[o + i]); return s; };
const u32 = (b, o) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const u24 = (b, o) => (b[o] << 16) | (b[o + 1] << 8) | b[o + 2];
const u32le = (b, o) => ((b[o + 3] << 24) | (b[o + 2] << 16) | (b[o + 1] << 8) | b[o]) >>> 0;
const syncsafe = (b, o) => ((b[o] & 127) << 21) | ((b[o + 1] & 127) << 14) | ((b[o + 2] & 127) << 7) | (b[o + 3] & 127);
const num = v => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : 0; };
const year = v => { const m = /\d{4}/.exec(v || ''); return m ? +m[0] : 0; };

function unsync(b) {
  const out = new Uint8Array(b.length); let j = 0;
  for (let i = 0; i < b.length; i++) { out[j++] = b[i]; if (b[i] === 0xff && b[i + 1] === 0) i++; }
  return out.subarray(0, j);
}

function text(b, enc) {
  if (enc === 1 || enc === 2) {
    let le = enc === 1;
    if (b[0] === 0xff && b[1] === 0xfe) { le = true; b = b.subarray(2); }
    else if (b[0] === 0xfe && b[1] === 0xff) { le = false; b = b.subarray(2); }
    let s = '';
    for (let i = 0; i + 1 < b.length; i += 2) s += String.fromCharCode(le ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1]);
    return s.replace(/\uFEFF/g, '');
  }
  if (enc === 3) return utf8.decode(b);
  // Many taggers write UTF-8 but label it Latin-1.
  try { return utf8Strict.decode(b); } catch { return latin.decode(b); }
}

// Index just past the terminator of an encoded string.
function afterNull(b, o, enc) {
  if (enc === 1 || enc === 2) { for (let i = o; i + 1 < b.length; i += 2) if (!b[i] && !b[i + 1]) return i + 2; }
  else for (let i = o; i < b.length; i++) if (!b[i]) return i + 1;
  return b.length;
}

const ID3 = {
  TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist', TPE2: 'albumArtist', TP2: 'albumArtist',
  TALB: 'album', TAL: 'album', TCON: 'genre', TCO: 'genre', TRCK: 'track', TRK: 'track', TPOS: 'disc', TPA: 'disc',
  TYER: 'year', TYE: 'year', TDRC: 'year', TCOM: 'composer', TCM: 'composer',
};

function id3v2(b) {
  const t = {};
  if (ascii(b, 0, 3) !== 'ID3') return t;
  const ver = b[3], flags = b[5], size = syncsafe(b, 6);
  let d = b.subarray(10, 10 + size);
  if ((flags & 0x80) && ver < 4) d = unsync(d);
  let o = 0;
  if ((flags & 0x40) && ver > 2) o = ver === 3 ? u32(d, 0) + 4 : syncsafe(d, 0);
  const idLen = ver === 2 ? 3 : 4, head = ver === 2 ? 6 : 10;
  const validId = p => p >= d.length || d[p] === 0 || /^[A-Z][A-Z0-9]+$/.test(ascii(d, p, idLen));
  while (o + head <= d.length) {
    const id = ascii(d, o, idLen);
    if (!/^[A-Z][A-Z0-9]+$/.test(id)) break;
    let len = ver === 2 ? u24(d, o + 3) : ver === 3 ? u32(d, o + 4) : syncsafe(d, o + 4);
    if (ver === 4 && !validId(o + head + len) && validId(o + head + u32(d, o + 4))) len = u32(d, o + 4);
    if (!len || o + head + len > d.length) break;
    let f = d.subarray(o + head, o + head + len);
    const fl = ver === 2 ? 0 : d[o + 9];
    o += head + len;
    if (ver === 4) {
      if (fl & 0x0c) continue;
      if (fl & 0x40) f = f.subarray(1);
      if (fl & 0x01) f = f.subarray(4);
      if ((fl & 0x02) || (flags & 0x80)) f = unsync(f);
    } else if (fl & 0xc0) continue;

    const enc = f[0];
    if (ID3[id]) {
      const v = text(f.subarray(1), enc).split('\0').map(s => s.trim()).filter(Boolean).join(', ');
      if (v && !t[ID3[id]]) t[ID3[id]] = v;
    } else if (id === 'USLT' || id === 'ULT') {
      t.lyrics ||= text(f.subarray(afterNull(f, 4, enc)), enc).replace(/\0/g, '').trim();
    } else if (id === 'APIC' || id === 'PIC') {
      let p, mime;
      if (id === 'PIC') { mime = ascii(f, 1, 3) === 'PNG' ? 'image/png' : 'image/jpeg'; p = 4; }
      else { p = afterNull(f, 1, 0); mime = ascii(f, 1, p - 2); }
      const kind = f[p], data = f.subarray(afterNull(f, p + 1, enc));
      if (data.length > 100 && (!t.picture || kind === 3)) t.picture = { mime, data };
    }
  }
  if (t.genre) t.genre = t.genre.replace(/^\(\d+\)(?=.)/, '');
  return t;
}

function id3v1(b) {
  const o = b.length - 128, t = {};
  if (o < 0 || ascii(b, o, 3) !== 'TAG') return t;
  const s = (p, n) => text(b.subarray(o + p, o + p + n), 0).split('\0')[0].trim();
  t.title = s(3, 30); t.artist = s(33, 30); t.album = s(63, 30); t.year = s(93, 4);
  if (!b[o + 125] && b[o + 126]) t.track = String(b[o + 126]);
  return t;
}

function* atoms(b, o, end) {
  while (o + 8 <= end) {
    let size = u32(b, o), head = 8;
    if (size === 1) { size = u32(b, o + 8) * 2 ** 32 + u32(b, o + 12); head = 16; }
    if (size === 0) size = end - o;
    if (size < head || o + size > end) return;
    yield { type: ascii(b, o + 4, 4), start: o + head, end: o + size };
    o += size;
  }
}
const atom = (b, s, e, type) => { for (const a of atoms(b, s, e)) if (a.type === type) return a; };

function mp4(b) {
  const t = {}, moov = atom(b, 0, b.length, 'moov');
  if (!moov) return t;
  for (const trak of atoms(b, moov.start, moov.end)) {
    if (trak.type !== 'trak') continue;
    let a = trak;
    for (const n of ['mdia', 'minf', 'stbl', 'stsd']) a = a && atom(b, a.start, a.end, n);
    if (a && ascii(b, a.start + 12, 4) === 'drms') t.drm = true;
  }
  const udta = atom(b, moov.start, moov.end, 'udta');
  const meta = udta && atom(b, udta.start, udta.end, 'meta');
  const ilst = meta && (atom(b, meta.start + 4, meta.end, 'ilst') || atom(b, meta.start, meta.end, 'ilst'));
  if (!ilst) return t;
  const map = { '\xa9nam': 'title', '\xa9ART': 'artist', 'aART': 'albumArtist', '\xa9alb': 'album', '\xa9gen': 'genre', '\xa9day': 'year', '\xa9lyr': 'lyrics', '\xa9wrt': 'composer' };
  for (const it of atoms(b, ilst.start, ilst.end)) {
    const d = atom(b, it.start, it.end, 'data');
    if (!d) continue;
    const v = b.subarray(d.start + 8, d.end);
    if (map[it.type]) t[map[it.type]] = utf8.decode(v).trim();
    else if (it.type === 'trkn') t.track = String((v[2] << 8) | v[3]);
    else if (it.type === 'disk') t.disc = String((v[2] << 8) | v[3]);
    else if (it.type === 'covr' && !t.picture && v.length > 100) t.picture = { mime: v[0] === 0x89 ? 'image/png' : 'image/jpeg', data: v };
  }
  return t;
}

function vorbis(b) {
  const t = {};
  let o = 4 + u32le(b, 0);
  const n = u32le(b, o); o += 4;
  const map = { TITLE: 'title', ARTIST: 'artist', ALBUMARTIST: 'albumArtist', 'ALBUM ARTIST': 'albumArtist', ALBUM: 'album', GENRE: 'genre', DATE: 'year', YEAR: 'year', TRACKNUMBER: 'track', DISCNUMBER: 'disc', LYRICS: 'lyrics', UNSYNCEDLYRICS: 'lyrics', COMPOSER: 'composer' };
  for (let i = 0; i < n && o + 4 <= b.length; i++) {
    const len = u32le(b, o); o += 4;
    if (o + len > b.length) break;
    const s = utf8.decode(b.subarray(o, o + len)); o += len;
    const eq = s.indexOf('='); if (eq < 1) continue;
    const k = s.slice(0, eq).toUpperCase(), v = s.slice(eq + 1).trim();
    if (k === 'METADATA_BLOCK_PICTURE') {
      try { t.picture ||= flacPicture(Uint8Array.from(atob(v), c => c.charCodeAt(0))); } catch { /* unreadable cover */ }
    } else if (map[k] && v) {
      const f = map[k];
      t[f] = t[f] && (f === 'artist' || f === 'genre' || f === 'composer') ? t[f] + ', ' + v : t[f] || v;
    }
  }
  return t;
}

function flacPicture(b) {
  let o = 4;
  const ml = u32(b, o), mime = ascii(b, o + 4, ml); o += 4 + ml;
  o += 4 + u32(b, o) + 16;
  const len = u32(b, o);
  return { mime, data: b.subarray(o + 4, o + 4 + len) };
}

function flac(b, o) {
  let t = {}, pic; o += 4;
  for (let last = false; !last && o + 4 <= b.length;) {
    last = !!(b[o] & 0x80);
    const type = b[o] & 0x7f, len = u24(b, o + 1), d = b.subarray(o + 4, o + 4 + len);
    if (type === 4) t = vorbis(d);
    if (type === 6 && (!pic || u32(d, 0) === 3)) pic = flacPicture(d);
    o += 4 + len;
  }
  if (pic) t.picture = pic;
  return t;
}

function ogg(b) {
  // Rebuild the second packet, which holds the comments, across Ogg pages.
  let o = 0, packet = 0; const parts = [];
  while (o + 27 <= b.length && ascii(b, o, 4) === 'OggS' && packet < 2) {
    const segs = b[o + 26]; let p = o + 27 + segs;
    for (let i = 0; i < segs; i++) {
      const len = b[o + 27 + i];
      if (packet === 1) parts.push(b.subarray(p, p + len));
      p += len;
      if (len < 255) packet++;
    }
    o = p;
  }
  const all = new Uint8Array(parts.reduce((s, x) => s + x.length, 0)); let j = 0;
  for (const x of parts) { all.set(x, j); j += x.length; }
  if (ascii(all, 0, 8) === 'OpusTags') return vorbis(all.subarray(8));
  if (ascii(all, 1, 6) === 'vorbis') return vorbis(all.subarray(7));
  return {};
}

function riff(b) {
  const le = ascii(b, 0, 4) === 'RIFF', rd = le ? u32le : u32;
  let t = {};
  for (let o = 12; o + 8 <= b.length;) {
    const id = ascii(b, o, 4), len = rd(b, o + 4), s = o + 8;
    if (id.toUpperCase() === 'ID3 ') t = { ...t, ...id3v2(b.subarray(s, s + len)) };
    else if (id === 'LIST' && ascii(b, s, 4) === 'INFO') {
      const map = { INAM: 'title', IART: 'artist', IPRD: 'album', IGNR: 'genre', ICRD: 'year', ITRK: 'track' };
      for (let p = s + 4; p + 8 <= s + len;) {
        const k = ascii(b, p, 4), n = u32le(b, p + 4);
        if (map[k]) t[map[k]] ||= text(b.subarray(p + 8, p + 8 + n), 0).split('\0')[0].trim();
        p += 8 + n + (n & 1);
      }
    }
    o = s + len + (len & 1);
  }
  return t;
}

export function fromFileName(name) {
  const base = name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
  const m = /^(\d{1,3})(?:\s*[-.)]\s*|\s+)(?=\D)/.exec(base);
  const rest = m ? base.slice(m[0].length) : base;
  const parts = rest.split(/\s+[-–]\s+/);
  return parts.length >= 2
    ? { track: m?.[1], artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() }
    : { track: m?.[1], title: rest || base };
}

export function readTags(b, name) {
  let t = {};
  try {
    const sig = ascii(b, 0, 4);
    if (sig.startsWith('ID3')) {
      t = id3v2(b);
      const after = 10 + syncsafe(b, 6);
      if (ascii(b, after, 4) === 'fLaC') t = { ...t, ...flac(b, after) };
    } else if (sig === 'fLaC') t = flac(b, 0);
    else if (sig === 'OggS') t = ogg(b);
    else if (sig === 'RIFF' || sig === 'FORM') t = riff(b);
    else if (ascii(b, 4, 4) === 'ftyp') t = mp4(b);
  } catch (e) { console.warn('Could not read tags', name, e); }
  const old = id3v1(b), fn = fromFileName(name);
  const tagged = !!(t.title || old.title);
  return {
    title: t.title || old.title || fn.title,
    artist: t.artist || old.artist || (tagged ? '' : fn.artist) || '',
    album: t.album || old.album || '',
    albumArtist: t.albumArtist || '',
    genre: t.genre || '',
    composer: t.composer || '',
    track: num(t.track || old.track || fn.track),
    disc: num(t.disc),
    year: year(t.year || old.year),
    lyrics: t.lyrics || '',
    picture: t.picture,
    drm: !!t.drm,
  };
}

// "[01:23.45] line" → [{ t: 83.45, line }]. Returns null when there are no timestamps.
export function parseLrc(src) {
  const out = []; const off = /\[offset:\s*([+-]?\d+)\]/i.exec(src);
  const shift = off ? -off[1] / 1000 : 0;
  for (const raw of src.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if (!stamps.length) continue;
    const line = raw.replace(/\[[^\]]*\]/g, '').replace(/<\d+:\d+[^>]*>/g, '').trim();
    for (const s of stamps) out.push({ t: Math.max(0, +s[1] * 60 + parseFloat(s[2].replace(':', '.')) + shift), line });
  }
  return out.length ? out.sort((a, b) => a.t - b.t) : null;
}
