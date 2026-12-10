/**
 * The homepage hero's picture: the generated astronomical clock (Higgsfield
 * job 7a70eecb-a9ee-44df-ab2e-c9cd409bf5ca, "hero13", 10880 x 6120) with a
 * small bronze ornament laid into each gap between the sign circles, cut from
 * a generated ornament sheet (Higgsfield job
 * 66f87eb5-1cd6-4eb2-8f85-1babd58ee653, 5440 x 3060), and the Cancer circle's
 * glyph laid again from the repository's own icon (cancerGlyph below). Every
 * other pixel of the picture is untouched.
 *
 *   node scripts/build-hero-picture.mjs --picture <hero13.png> --ornament <ornament.png> --out <hero.png> [--start-frame <start.jpg>] [--keep-cancer]
 *
 * --start-frame also writes the 3840 x 2160 JPEG (quality 95, no chroma
 * subsampling) that is uploaded as the hero film's start frame. --keep-cancer
 * leaves the Cancer glyph as generated, which reproduces the picture approved
 * on 2026-12-09 (the start frame of the v5 film) pixel for pixel. Neither
 * original nor any result is committed; the film and its posters are cut by
 * scripts/build-hero-film.mjs, and docs/platform/zodiacs-ai/CARD-ART.md
 * ("Homepage hero film") has the generation settings.
 */
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

sharp.cache(false);
const ROOT = fileURLToPath(new URL('../', import.meta.url));

function arg(flag, fallback = null) {
  const at = process.argv.indexOf(flag);
  return at === -1 ? fallback : process.argv[at + 1];
}

const picture = arg('--picture');
const ornament = arg('--ornament');
const out = arg('--out');
const startFrame = arg('--start-frame');
const keepCancer = process.argv.includes('--keep-cancer');
if (!picture || !ornament || !out) {
  console.error('Usage: node scripts/build-hero-picture.mjs --picture <hero13.png> --ornament <ornament.png> --out <hero.png> [--start-frame <start.jpg>] [--keep-cancer]');
  process.exit(1);
}

/** How strongly the ornament shows (screen blend) and its width as a share of the gap. */
const STRENGTH = 0.88;
const SIZE = 1;
/** Sign circle centres and radii in the 10880 x 6120 picture, Taurus to Scorpio. */
const HERO_PICTURE_DISCS = [
  [3040, 5620, 440], [3857, 4390, 400], [4787, 3400, 372], [5919, 2682, 352],
  [7143, 2225, 345], [8454, 1991, 340], [9797, 1991, 335],
];

/**
 * The Cancer circle. The generated picture drew every sign's canonical glyph
 * turned with the band: measured against the icons, the other six glyphs'
 * level lines lie along the band within 3 degrees, from Taurus (57 degrees
 * off level) to Scorpio (4 degrees the other way). At the Cancer circle the
 * band runs 39 degrees off level and the generated glyph is the canonical one
 * turned 31 degrees, which reads as the number 69. The glyph is laid again
 * here level with the circle's long axis (6 degrees off level in the
 * picture, leaning the band's way), so it reads as the sign.
 */
const CANCER = {
  icon: 'public/assets/sdk/zodiac-icons/circle/cancer.png',
  // The enamel's ellipse (moments of the circle's pixels): centre, semi-axes and the tilt of its long axis, in degrees.
  cx: 4787, cy: 3403, a: 378.2, b: 293, tilt: -5.7,
  // The glyph in the circle's own frame: its turn from the long axis (degrees), its size against the icon's (Gemini's
  // and Leo's glyphs measure 1.19 and 1.20), and how far each side of its strokes is widened, as a share of the
  // circle's radius, which brings its strokes to Gemini's and Leo's (0.089 of the radius).
  turn: 0, scale: 1.196, widen: 0.006,
  // The photograph's edge at this spot, measured on the glyph it replaces: a soft edge sharpened by an unsharp mask,
  // with a lighter halo outside the stroke and a darker rim inside it.
  edge: { sigma: 1, haloSigma: 1.98, amount: 0.775, halo: 1.65, rim: 1.12 },
  // How far round the photographed glyph its edge and halo reach, in pixels.
  reach: 10,
};

/** Each pixel's distance to the nearest pixel where `on` is 0 (exact Euclidean distance transform). */
function distance(on, w, h) {
  const INF = 1e20, m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  const g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = on[i] ? INF : 0;
  const pass = (n) => {
    let k = 0;
    v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; pass(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; pass(w); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); }
  return g;
}

/** A gaussian blur of a float image, edges held. */
function gauss(src, w, h, sigma) {
  const rad = Math.ceil(sigma * 3), k = new Float64Array(2 * rad + 1);
  let sum = 0;
  for (let i = -rad; i <= rad; i++) sum += k[i + rad] = Math.exp(-(i * i) / (2 * sigma * sigma));
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float64Array(w * h), res = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -rad; i <= rad; i++) s += src[y * w + Math.min(w - 1, Math.max(0, x + i))] * k[i + rad];
    tmp[y * w + x] = s;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -rad; i <= rad; i++) s += tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x] * k[i + rad];
    res[y * w + x] = s;
  }
  return res;
}

/**
 * Carries values from where `weight` is 1 smoothly into where it is 0 (normalized convolution). With `wide`, a
 * second pass that much wider takes over where the first finds too little; without it, places far from any weight
 * lean towards `fallback`.
 */
function spreader(weight, w, h, sigma, wide = 0) {
  const b = gauss(weight, w, h, sigma), B = wide ? gauss(weight, w, h, wide * sigma) : null;
  return (values, fallback = 0) => {
    const vw = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) vw[i] = values[i] * weight[i];
    const a = gauss(vw, w, h, sigma), A = B ? gauss(vw, w, h, wide * sigma) : null, res = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) res[i] = B ? (a[i] + 0.02 * A[i]) / (b[i] + 0.02 * B[i] + 1e-9) : (a[i] + 0.01 * fallback) / (b[i] + 0.01);
    return res;
  };
}

/**
 * The Cancer circle with its glyph laid again, as an overlay for the picture: the generated glyph is filled in from
 * the enamel round it (its light and grain, not a flat patch), and the canonical glyph is drawn into the circle's
 * own frame, so it is foreshortened as the circle is, in the generated glyph's ink and with the photograph's edge.
 * Only pixels inside the circle change.
 */
async function cancerGlyph(file, D = CANCER) {
  const R = Math.ceil(D.a * 1.15), left = Math.round(D.cx) - R, top = Math.round(D.cy) - R, w = 2 * R, h = 2 * R, n = w * h;
  const P = await sharp(file).extract({ left, top, width: w, height: h }).removeAlpha().raw().toBuffer();
  const t = (D.tilt * Math.PI) / 180, ct = Math.cos(t), st = Math.sin(t);
  /** A point of the overlay in the circle's own frame, where the enamel's edge is the unit circle. */
  const unit = (x, y) => {
    const dx = left + x - D.cx, dy = top + y - D.cy;
    return [(dx * ct + dy * st) / D.a, (-dx * st + dy * ct) / D.b];
  };
  const r = new Float64Array(n), L = new Float64Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const j = y * w + x, [u, v] = unit(x + 0.5, y + 0.5);
    r[j] = Math.hypot(u, v);
    L[j] = 0.2126 * P[j * 3] + 0.7152 * P[j * 3 + 1] + 0.0722 * P[j * 3 + 2];
  }
  const channels = (fn) => [0, 1, 2].map((c) => { const a = new Float64Array(n); for (let j = 0; j < n; j++) a[j] = P[j * 3 + c]; return fn(a, c); });

  // 1. The generated glyph: the large dark shapes on the enamel (the small dark specks stay), with its edge and halo.
  const enamel = Float64Array.from(L.filter((_, j) => r[j] < 0.85)).sort();
  const enamelLum = enamel[Math.floor(enamel.length * 0.6)];
  const dark = new Uint8Array(n);
  for (let j = 0; j < n; j++) dark[j] = r[j] < 0.95 && L[j] < enamelLum * 0.58 ? 1 : 0;
  const glyph = new Uint8Array(n), seen = new Uint8Array(n), stack = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (!dark[s] || seen[s]) continue;
    const part = [];
    let sp = 0;
    stack[sp++] = s; seen[s] = 1;
    while (sp) {
      const p = stack[--sp], x = p % w;
      part.push(p);
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && dark[q] && !seen[q]) { seen[q] = 1; stack[sp++] = q; }
    }
    if (part.length > 2000) for (const p of part) glyph[p] = 1;
  }
  const toGlyph = distance(glyph.map((v) => 1 - v), w, h), toDark = distance(dark.map((v) => 1 - v), w, h), inGlyph = distance(glyph, w, h);
  const hole = new Uint8Array(n);
  for (let j = 0; j < n; j++) hole[j] = toGlyph[j] <= D.reach ? 1 : 0;

  // 2. The enamel under it: the light of the plain enamel round it carried in, and its grain, taken from plain enamel
  //    a step away in several directions and mixed so the grain keeps its strength.
  const plain = new Float64Array(n);
  for (let j = 0; j < n; j++) plain[j] = r[j] < 0.95 && toDark[j] > D.reach + 2 ? 1 : 0;
  const enamelSpread = spreader(plain, w, h, 10, 3);
  const low = channels((a) => enamelSpread(a));
  const step = Math.round(0.19 * D.a), offsets = [];
  for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2]]) offsets.push([ox * step, oy * step]);
  const sources = offsets.map(([ox, oy]) => {
    const m = new Float64Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xx = x + ox, yy = y + oy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) { const q = yy * w + xx; m[y * w + x] = r[q] < 0.85 && toDark[q] > D.reach + 2 ? 1 : 0; }
    }
    return gauss(m, w, h, 3);
  });
  const grain = [0, 1, 2].map(() => new Float64Array(n));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const j = y * w + x;
    if (!hole[j]) { for (let c = 0; c < 3; c++) grain[c][j] = P[j * 3 + c] - low[c][j]; continue; }
    let weight = 0;
    const acc = [0, 0, 0];
    offsets.forEach(([ox, oy], k) => {
      const s = sources[k][j];
      if (s < 0.05) return;
      const q = (y + oy) * w + x + ox;
      weight += s * s;
      for (let c = 0; c < 3; c++) acc[c] += s * (P[q * 3 + c] - low[c][q]);
    });
    for (let c = 0; c < 3; c++) grain[c][j] = weight > 0 ? acc[c] / Math.sqrt(weight) : 0;
  }

  // 3. The generated glyph's ink, as it falls across the circle.
  const core = new Float64Array(n);
  for (let j = 0; j < n; j++) core[j] = inGlyph[j] >= 6 ? 1 : 0;
  const inkSpread = spreader(core, w, h, 0.16 * D.a);
  const ink = channels((a) => { const v = Float64Array.from(a.filter((_, j) => core[j])).sort(); return inkSpread(a, v[v.length >> 1]); });

  // 4. The canonical glyph: the icon's dark shape at twice its size, widened, drawn into the circle's frame (turned,
  //    scaled and foreshortened with the circle) with 4 x 4 samples a pixel, then given the photograph's edge.
  const IS = 2048, IC = 511.5 / 1024, IR = 471.5 / 1024; // the icon's circle: centre 511.5, radius 471.5 of 1024
  const icon = await sharp(`${ROOT}${D.icon}`).resize(IS, IS, { kernel: 'cubic' }).ensureAlpha().raw().toBuffer();
  const outside = new Uint8Array(IS * IS);
  for (let i = 0; i < IS * IS; i++) outside[i] = icon[i * 4 + 3] > 128 && (icon[i * 4] + icon[i * 4 + 1] + icon[i * 4 + 2]) / 3 < 105 ? 0 : 1;
  const toShape = distance(outside, IS, IS), grow = (D.widen / D.scale) * IR * IS;
  const turn = (D.turn * Math.PI) / 180, tc = Math.cos(turn), ts = Math.sin(turn), S = 4;
  const cover = new Float64Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (r[y * w + x] > 0.98) continue;
    let c = 0;
    for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) {
      const [u, v] = unit(x + (sx + 0.5) / S, y + (sy + 0.5) / S);
      const ix = Math.floor((IC + (IR * (u * tc + v * ts)) / D.scale) * IS), iy = Math.floor((IC + (IR * (-u * ts + v * tc)) / D.scale) * IS);
      if (ix >= 0 && iy >= 0 && ix < IS && iy < IS && toShape[iy * IS + ix] <= grow) c++;
    }
    cover[y * w + x] = c / (S * S);
  }
  const E = D.edge, soft = gauss(cover, w, h, E.sigma), wide = gauss(cover, w, h, E.haloSigma), alpha = new Float64Array(n);
  for (let j = 0; j < n; j++) {
    const v = (1 + E.amount) * soft[j] - E.amount * wide[j];
    alpha[j] = v < 0 ? v * E.halo : v > 1 ? 1 + (v - 1) * E.rim : v;
  }

  // 5. Enamel (filled where the generated glyph was), with the new glyph's ink over it.
  const res = Buffer.from(P);
  for (let j = 0; j < n; j++) {
    if (!hole[j] && Math.abs(alpha[j]) < 1e-4) continue;
    for (let c = 0; c < 3; c++) {
      const base = hole[j] ? low[c][j] + grain[c][j] : P[j * 3 + c];
      res[j * 3 + c] = Math.max(0, Math.min(255, Math.round(base * (1 - alpha[j]) + (ink[c][j] + grain[c][j]) * alpha[j])));
    }
  }
  return { input: await sharp(res, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer(), left, top };
}

const om = await sharp(ornament).metadata();
const k = om.width / 1400;
// The star with one scroll on each side, its two ends faded out.
const cw = Math.round(640 * k);
const chh = Math.round(260 * k);
const core = await sharp(ornament)
  .extract({ left: Math.round(380 * k), top: Math.round(264 * k), width: cw, height: chh })
  .removeAlpha()
  .raw()
  .toBuffer();
for (let y = 0; y < chh; y++) {
  for (let x = 0; x < cw; x++) {
    const e = Math.min(x, cw - 1 - x) / (cw * 0.07);
    const f = Math.min(1, e) * STRENGTH;
    const i = (y * cw + x) * 3;
    for (let c = 0; c < 3; c++) {
      const v = core[i + c];
      core[i + c] = Math.max(0, Math.min(255, (v - 10) * 1.04 * f));
    }
  }
}
const orn = await sharp(core, { raw: { width: cw, height: chh, channels: 3 } }).png().toBuffer();

const layers = [];
for (let i = 0; i < HERO_PICTURE_DISCS.length - 1; i++) {
  const [x1, y1, r1] = HERO_PICTURE_DISCS[i];
  const [x2, y2, r2] = HERO_PICTURE_DISCS[i + 1];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const gap = dist - r1 - r2;
  // The middle of the gap itself (not of the centres), pushed out a little onto the curve of the band.
  const t = (r1 + gap / 2) / dist;
  const nx = dy / dist;
  const ny = -dx / dist;
  const sag = (dist * dist) / (8 * 6400);
  const mx = x1 + dx * t - Math.abs(nx) * sag;
  const my = y1 + dy * t - Math.abs(ny) * sag;
  const w = Math.round(gap * SIZE);
  const h = Math.round((w * chh) / cw);
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const piece = await sharp(orn)
    .resize(w, h, { kernel: 'lanczos3' })
    .rotate(ang, { background: '#000' })
    .blur(0.6)
    .png()
    .toBuffer();
  const pm = await sharp(piece).metadata();
  layers.push({ input: piece, left: Math.round(mx - pm.width / 2), top: Math.round(my - pm.height / 2), blend: 'screen' });
}

// The Cancer circle goes under the ornaments, which never reach into a circle.
const cancer = keepCancer ? [] : [await cancerGlyph(picture)];
const result = await sharp(picture).composite([...cancer, ...layers]).png({ compressionLevel: 3 }).toBuffer();
await sharp(result).toFile(out);
console.log(`build-hero-picture: ${layers.length} ornaments${keepCancer ? '' : ' and the Cancer glyph'} laid into ${out}`);
if (startFrame) {
  await sharp(result)
    .flatten({ background: '#000' })
    .resize(3840, 2160, { kernel: 'lanczos3' })
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .toFile(startFrame);
  console.log(`build-hero-picture: start frame ${startFrame}`);
}
