// Base-colour images: decoded, cut to the part of the image a body's UVs use,
// the cloth's hue moved, resized, packed side by side for an atlas, written as
// WebP. An image here is { w, h, px } with px RGB bytes, row by row from the top.
import sharp from "sharp";

const WEBP = { quality: 85, effort: 6, smartSubsample: true }; // README: why these
sharp.cache(false);
sharp.concurrency(1); // one thread: the same bytes on every run

export async function decode(bytes) {
  const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 3) throw new Error("texture: an image of " + info.channels + " channels");
  return { w: info.width, h: info.height, px: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

// The rectangle of an image (in its pixels) that UVs `uv` (pairs) reach, with
// a margin for filtering. UVs past 0 to 1 read the image as repeating, as a
// sampler would, so the rectangle may run past the image and wrap. A
// rectangle that would take in the whole image and does not wrap is the whole image.
export function uvBox(uv, w, h) {
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < uv.length; i += 2) {
    u0 = Math.min(u0, uv[i]), u1 = Math.max(u1, uv[i]);
    v0 = Math.min(v0, uv[i + 1]), v1 = Math.max(v1, uv[i + 1]);
  }
  const side = (a, b, n) => {
    const m = Math.ceil(n / 64);
    let lo = Math.floor(a * n) - m, hi = Math.ceil(b * n) + m;
    if (a >= 0 && b <= 1 && hi - lo >= n) (lo = 0), (hi = n);
    return [lo, hi];
  };
  const [x0, x1] = side(u0, u1, w), [y0, y1] = side(v0, v1, h);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// The pixels of `box`, the image repeating outside itself.
export function cut(img, box) {
  const px = new Uint8Array(box.w * box.h * 3);
  for (let y = 0; y < box.h; y++) {
    const sy = (((box.y + y) % img.h) + img.h) % img.h;
    for (let x = 0; x < box.w; x++) {
      const sx = (((box.x + x) % img.w) + img.w) % img.w, s = (sy * img.w + sx) * 3, d = (y * box.w + x) * 3;
      px[d] = img.px[s], px[d + 1] = img.px[s + 1], px[d + 2] = img.px[s + 2];
    }
  }
  return { w: box.w, h: box.h, px };
}

// Scaled to fit inside max x max, never up.
export async function fit(img, max) {
  const k = Math.min(1, max / Math.max(img.w, img.h));
  if (k === 1) return img;
  const w = Math.max(1, Math.round(img.w * k)), h = Math.max(1, Math.round(img.h * k));
  const data = await sharp(img.px, { raw: { width: img.w, height: img.h, channels: 3 } })
    .resize(w, h, { fit: "fill", kernel: "lanczos3" })
    .raw()
    .toBuffer();
  return { w, h, px: new Uint8Array(data.buffer, data.byteOffset, data.length) };
}

// The gallery's recolour (.superpowers/model-gallery/page/index.html), ported:
// the most common saturated hue outside the warm band of skin and leather is
// found, and every saturated pixel within `reach` degrees of it (40, the
// gallery's) is moved to `to` degrees, keeping `keep` of its distance from the
// peak (1, the gallery's: every hue moves by the same amount; less draws the
// band's hues together onto `to`), its saturation and lightness multiplied by
// `sat` and `light` (1, the gallery's; at most 1). Warm tones (8 to 50
// degrees) are left alone. Works on the stored sRGB values, as the gallery did.
export function recolour(img, to, reach = 40, keep = 1, sat = 1, light = 1) {
  const p = img.px, bins = new Float64Array(36), warm = (h) => h > 8 / 360 && h < 50 / 360;
  const hsl = new Float64Array(3), rgb = new Float64Array(3);
  for (let i = 0; i < p.length; i += 3) {
    toHsl(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255, hsl);
    if (hsl[1] > 0.25 && hsl[2] > 0.12 && hsl[2] < 0.9 && !warm(hsl[0])) bins[Math.floor(hsl[0] * 36) % 36] += hsl[1];
  }
  let peak = 0;
  for (let i = 1; i < 36; i++) if (bins[i] > bins[peak]) peak = i;
  const ph = (peak + 0.5) / 36, band = reach / 360;
  let moved = 0;
  for (let i = 0; i < p.length; i += 3) {
    toHsl(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255, hsl);
    // the signed distance from the peak, the short way round
    let dh = hsl[0] - ph;
    dh -= Math.round(dh);
    if (!(hsl[1] > 0.18 && Math.abs(dh) < band && !warm(hsl[0]))) continue;
    fromHsl((to / 360 + keep * dh + 2) % 1, Math.min(1, hsl[1] * sat), Math.min(1, hsl[2] * light), rgb);
    p[i] = Math.round(rgb[0] * 255), p[i + 1] = Math.round(rgb[1] * 255), p[i + 2] = Math.round(rgb[2] * 255);
    moved++;
  }
  return { peak: ph * 360, moved: moved / (p.length / 3) };
}

function toHsl(r, g, b, o) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  o[0] = h, o[1] = s, o[2] = l;
}
function fromHsl(h, s, l, o) {
  if (s === 0) return void (o[0] = o[1] = o[2] = l);
  const q = l <= 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * 6 * (2 / 3 - t);
    return p;
  };
  o[0] = f(h + 1 / 3), o[1] = f(h), o[2] = f(h - 1 / 3);
}

// Images side by side, top-aligned, on a black ground. Returns the image and
// each one's place.
export function pack(imgs) {
  const w = imgs.reduce((s, i) => s + i.w, 0), h = Math.max(...imgs.map((i) => i.h));
  const px = new Uint8Array(w * h * 3), at = [];
  let x0 = 0;
  for (const img of imgs) {
    for (let y = 0; y < img.h; y++) px.set(img.px.subarray(y * img.w * 3, (y + 1) * img.w * 3), (y * w + x0) * 3);
    at.push({ x: x0, y: 0, w: img.w, h: img.h });
    x0 += img.w;
  }
  return { img: { w, h, px }, at };
}

export async function webp(img) {
  const b = await sharp(img.px, { raw: { width: img.w, height: img.h, channels: 3 } }).webp(WEBP).toBuffer();
  return new Uint8Array(b.buffer, b.byteOffset, b.length);
}
