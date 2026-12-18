// Search that copes with the many ways Hindi, Urdu and Gujarati words are written in Latin letters
// (pyaar/pyar, deewana/diwana, hain/hein, zindagi/jindagi), with titles in Devanagari or Gujarati
// script, and with small typos.

const VOWEL = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e', 'ॲ': 'e' };
const SIGN = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
const CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f', 'य़': 'y',
};
const NUKTA = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'd', 'ढ': 'dh', 'फ': 'f', 'य': 'y' };

// Devanagari and Gujarati to rough Latin spelling, the way the words are usually typed.
export function latin(s) {
  if (!/[\u0900-\u097f\u0a80-\u0aff]/.test(s)) return s;
  const ch = [...s].map(c => {
    const n = c.codePointAt(0);
    return n >= 0xa80 && n <= 0xaff ? String.fromCodePoint(n - 0x180) : c; // Gujarati mirrors Devanagari
  });
  let out = '', open = false; // open: a consonant still carries its inherent "a"
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i], n = c.codePointAt(0);
    if (CONS[c] !== undefined) {
      if (open) out += 'a';
      let k = CONS[c];
      if (ch[i + 1] === '\u093c') { k = NUKTA[c] || k; i++; }
      out += k; open = true;
    } else if (SIGN[c] !== undefined) { out += SIGN[c]; open = false; }
    else if (c === '\u094d') open = false; // virama
    else if (c === 'ं' || c === 'ँ') { if (open) out += 'a'; out += 'n'; open = false; }
    else if (c === 'ः') { if (open) out += 'a'; out += 'h'; open = false; }
    else if (VOWEL[c] !== undefined) { if (open) out += 'a'; out += VOWEL[c]; open = false; }
    else if (n >= 0x966 && n <= 0x96f) { open = false; out += String(n - 0x966); }
    else if (c === '\u093c') { /* stray nukta */ }
    else { open = false; out += c; } // the final inherent "a" of a word is not spoken
  }
  return out;
}

function word(w) {
  if (/^\d+$/.test(w)) return w;
  w = w.replace(/ee|ii|ie/g, 'i').replace(/oo|uu/g, 'u').replace(/ou/g, 'au').replace(/ei/g, 'ai')
    .replace(/(.)\1+/g, '$1')
    .replace(/ck/g, 'k').replace(/ph/g, 'f').replace(/([bcdgjkpstr])h/g, '$1')
    .replace(/q/g, 'k').replace(/z/g, 'j').replace(/w/g, 'v').replace(/x/g, 'ks')
    .replace(/(.)\1+/g, '$1');
  if (w.length > 3) w = w.replace(/([aeiou])n$/, '$1'); // nasal endings: sapnon/sapno, hain/hai
  return w;
}

// Words of a text, reduced to a spelling-independent form.
export function keys(s) {
  if (!s) return [];
  return latin(String(s)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(word);
}

// Levenshtein distance, giving up early once it exceeds max.
export function within(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < low) low = cur[j];
    }
    if (low > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

// How well one typed word fits one word of a text. Only the word still being typed may match a prefix.
function fit(q, d, last) {
  if (q === d) return 3;
  if (last && d.startsWith(q)) return q.length > 1 ? 2.2 : 1.2;
  if (q.length >= 4 && d.length >= 4) {
    if (within(q, d, q.length >= 8 ? 2 : 1)) return 1.6;
    if (d.includes(q)) return 1.1;
  }
  return 0;
}

// fields: [[words, weight], ...]. Returns 0 when some typed word matches nothing.
export function score(query, fields) {
  let sum = 0;
  for (let i = 0; i < query.length; i++) {
    const q = query[i], last = i === query.length - 1;
    let best = 0;
    for (const [words, weight] of fields) {
      for (const d of words) { const f = fit(q, d, last) * weight; if (f > best) best = f; }
    }
    if (!best) return 0;
    sum += best;
  }
  // Reward titles that begin with what was typed, in order.
  const [first] = fields;
  if (first && query.every((q, i) => first[0][i] && (first[0][i] === q || (i === query.length - 1 && first[0][i].startsWith(q))))) sum += 2;
  return sum;
}

// Finds the best entries. items: any objects; fieldsOf(item) → [[words, weight], ...].
export function rank(text, items, fieldsOf, limit = Infinity) {
  const query = keys(text);
  if (!query.length) return [];
  const hits = [];
  for (const it of items) { const s = score(query, fieldsOf(it)); if (s) hits.push([s, it]); }
  hits.sort((a, b) => b[0] - a[0]);
  return hits.slice(0, limit).map(h => h[1]);
}

// Similarity of two names or titles, 0–1, used when matching imported playlists.
export function likeness(a, b) {
  const x = keys(a).join(' '), y = keys(b).join(' ');
  if (!x || !y) return 0;
  if (x === y) return 1;
  const ta = new Set(x.split(' ')), tb = new Set(y.split(' '));
  let shared = 0; for (const t of ta) if (tb.has(t)) shared++;
  const jac = shared / (ta.size + tb.size - shared);
  const n = Math.max(x.length, y.length);
  return Math.max(jac, n <= 80 ? 1 - distance(x, y) / n : 0);
}

export function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
