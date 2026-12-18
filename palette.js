// Colour from artwork. Each cover gives a hue and a colourfulness; the whole interface is then
// tinted with it, using OKLCH so text stays readable whatever the hue.

const lin = x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const gam = x => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);

export function toOklch(r, g, b) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, Bb), h: (Math.atan2(Bb, A) * 180 / Math.PI + 360) % 360, a: A, b: Bb };
}

function rgb(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

// OKLCH to #rrggbb, lowering chroma until the colour fits in sRGB so the hue stays true.
export function hex(L, C, h, alpha) {
  let c = rgb(L, C, h);
  for (let k = C; k > 0 && c.some(v => v < -0.0005 || v > 1.0005); k -= 0.005) c = rgb(L, k, h);
  const out = '#' + c.map(v => Math.round(255 * gam(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('');
  return alpha == null ? out : out + Math.round(alpha * 255).toString(16).padStart(2, '0');
}

// Reads a small picture (RGBA pixels) and returns { h, c }: the main hue and how colourful it is.
export function tintOf(px) {
  const bins = new Float64Array(24); let weight = 0, chroma = 0, a = 0, b = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const o = toOklch(px[i], px[i + 1], px[i + 2]);
    if (o.L < 0.12 || o.L > 0.97) continue;
    const w = o.C * (0.4 + o.L);
    bins[Math.floor(o.h / 15) % 24] += w; weight += w; chroma += o.C; a += o.a * w; b += o.b * w;
  }
  const n = px.length / 4;
  if (!weight) return { h: 80, c: 0 };
  let top = 0; for (let i = 1; i < 24; i++) if (bins[i] + bins[(i + 23) % 24] * 0.5 > bins[top] + bins[(top + 23) % 24] * 0.5) top = i;
  // Average the hues inside the strongest band for a precise angle.
  let sa = 0, sb = 0;
  for (let i = 0; i < px.length; i += 4) {
    const o = toOklch(px[i], px[i + 1], px[i + 2]);
    if (o.L < 0.12 || o.L > 0.97) continue;
    const d = Math.abs(((o.h - (top * 15 + 7.5)) + 540) % 360 - 180);
    if (d < 30) { sa += o.a * o.C; sb += o.b * o.C; }
  }
  const h = (Math.atan2(sb || b, sa || a) * 180 / Math.PI + 360) % 360;
  return { h: Math.round(h), c: +(chroma / n).toFixed(3) };
}

export const GOLD = { h: 78, c: 0.11 }; // used before anything plays: the golden era

// Interface colours for a tint, dark or light.
export function palette(t = GOLD, dark = true) {
  const h = t.h, k = Math.max(0.12, Math.min(1, (t.c || 0) / 0.1)), ka = Math.max(0.45, k);
  return dark ? {
    bg: hex(0.165, 0.02 * k, h), raised: hex(0.215, 0.026 * k, h), high: hex(0.27, 0.03 * k, h),
    line: hex(0.34, 0.03 * k, h), text: hex(0.965, 0.008 * k, h), soft: hex(0.75, 0.035 * k, h),
    faint: hex(0.55, 0.03 * k, h), accent: hex(0.84, 0.135 * ka, h), on: hex(0.2, 0.045 * ka, h),
    glow: hex(0.62, 0.16 * ka, h, 0.55), deep: hex(0.24, 0.06 * ka, h), glass: hex(0.165, 0.02 * k, h, 0.72),
  } : {
    bg: hex(0.972, 0.008 * k, h), raised: hex(0.995, 0.003 * k, h), high: hex(0.925, 0.014 * k, h),
    line: hex(0.87, 0.016 * k, h), text: hex(0.2, 0.03 * k, h), soft: hex(0.46, 0.035 * k, h),
    faint: hex(0.64, 0.03 * k, h), accent: hex(0.5, 0.16 * ka, h), on: '#ffffff',
    glow: hex(0.72, 0.14 * ka, h, 0.5), deep: hex(0.9, 0.05 * ka, h), glass: hex(0.972, 0.008 * k, h, 0.78),
  };
}

// Relative luminance contrast, for checking.
export function contrast(x, y) {
  const lum = c => { const v = [1, 3, 5].map(i => lin(parseInt(c.slice(i, i + 2), 16))); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p);
  return (a + 0.05) / (b + 0.05);
}
