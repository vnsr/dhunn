// The shape of a song: loudness over time, measured once from the file and kept with the song
// (about 200 bytes), then drawn as the seek bar.

export const BARS = 160;

let ctx = null;
function decoder() {
  if (ctx) return ctx;
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Off) return null;
  // A low sample rate keeps memory small; fall back to common rates on browsers that refuse it.
  for (const rate of [8000, 16000, 22050, 44100]) { try { ctx = new Off(1, 1, rate); return ctx; } catch { /* try next */ } }
  return null;
}

// blob → base64 string of BARS loudness values (0–255), or null when it cannot be measured.
export async function measure(blob) {
  if (!blob || blob.size > 80e6) return null;
  const c = decoder(); if (!c) return null;
  const buf = await blob.arrayBuffer();
  const audio = await new Promise((ok, no) => {
    try { const p = c.decodeAudioData(buf, ok, no); p?.catch?.(no); } catch (e) { no(e); }
  });
  const len = audio.length, chans = [];
  for (let i = 0; i < audio.numberOfChannels; i++) chans.push(audio.getChannelData(i));
  if (!len) return null;
  const vals = new Float32Array(BARS); let max = 0;
  for (let b = 0; b < BARS; b++) {
    const s = Math.floor(b * len / BARS), e = Math.floor((b + 1) * len / BARS);
    const step = Math.max(1, Math.floor((e - s) / 1500));
    let sum = 0, n = 0;
    for (let i = s; i < e; i += step) {
      let v = 0; for (const d of chans) v += d[i];
      v /= chans.length; sum += v * v; n++;
    }
    vals[b] = Math.sqrt(sum / Math.max(1, n));
    if (vals[b] > max) max = vals[b];
  }
  const out = new Uint8Array(BARS);
  for (let b = 0; b < BARS; b++) out[b] = Math.round(255 * Math.pow(max ? vals[b] / max : 0, 0.75));
  let s = ''; for (const v of out) s += String.fromCharCode(v);
  return btoa(s);
}

export function decode(s) {
  if (!s) return null;
  try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; }
}

// Resamples the stored values to the number of bars that fit the width.
export function fitTo(vals, n) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * vals.length / n), b = Math.max(a + 1, Math.floor((i + 1) * vals.length / n));
    let m = 0; for (let j = a; j < b; j++) m = Math.max(m, vals[j]);
    out[i] = m / 255;
  }
  return out;
}
