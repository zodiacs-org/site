#!/usr/bin/env node
// The sign paintings, and the layers of the Today card's moving dial.
//
//   node scripts/build-sign-dial.mjs --masters <dir> [--cache <dir>] [--check <dir>]
//
// Every sign's picture is put together here from four photographed pieces: one
// clock-face background, that sign's sculpted figure, the clock hand and, on the
// Today card only, the Moon. <dir> holds the generated originals (never
// committed; docs/platform/zodiacs-ai/CARD-ART.md names each one's source):
//
//   plate.png          the clock face with its band of ten discs
//   plate-nohand.png   the same picture with its hand taken out
//   fig-<sign>.png     each figure, alone on black (twelve)
//   hand.png           the clock hand, alone on black, pointing left
//   moon.png           the Moon, alone on black
//
// It writes
//   public/assets/sign-art/<sign>-{720,1200}.webp   the flat painting, hand on the sign's own disc
//   public/assets/sign-dial/plate-<sign>.webp       the card's background with that sign on the middle disc
//   public/assets/sign-dial/fig-<sign>.webp         the figure with its cast shadow
//   public/assets/sign-dial/card-<sign>-720.webp    background, hand and figure as one picture (the Signs tab)
//   public/assets/sign-dial/{hand,moon}.webp
//   src/data/sign-dial.json                         where each layer sits, read by src/lib/sign-dial.ts
//
// The discs are not the photograph's own: each keeps its photographed light
// (gloss, edge shading, focus) and is repainted with the brand hue and the
// canonical glyph of the sign that sits there, so twelve backgrounds come from
// one picture and every possible run of signs along the band is exact.
//
// libvips output, so the pictures are not in the drift job. Run
// scripts/build-sign-art-avif.mjs afterwards for the AVIF copies. --cache keeps
// the painted backgrounds and cut-outs between runs; --check writes contact
// sheets to look at.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

sharp.cache(false);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const MASTERS = arg('--masters');
const CACHE = arg('--cache');
const CHECK = arg('--check');
if (!MASTERS) { console.error('usage: node scripts/build-sign-dial.mjs --masters <dir> [--cache <dir>] [--check <dir>]'); process.exit(1); }
for (const dir of [CACHE, CHECK]) if (dir) mkdirSync(dir, { recursive: true });

const ICONS = path.join(ROOT, 'public/assets/sdk/zodiac-icons/circle');
const ART_OUT = path.join(ROOT, 'public/assets/sign-art');
const DIAL_OUT = path.join(ROOT, 'public/assets/sign-dial');
const DATA_OUT = path.join(ROOT, 'src/data/sign-dial.json');
mkdirSync(DIAL_OUT, { recursive: true });

const W = 4992, H = 3328; // the working size of the background
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const HUE = { aries: '#DE8E79', taurus: '#B9D4BE', gemini: '#B29DD0', cancer: '#B6D4E4', leo: '#E0A9B4', virgo: '#B7D9B0', libra: '#D3A9DE', scorpio: '#B9DCE8', sagittarius: '#E0B080', capricorn: '#C0DEA8', aquarius: '#AE8FC9', pisces: '#A9D4C4' };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// The background as photographed shows ten discs, slots 0 to 9 from the left;
// slot 4 is the middle one, and the photograph has Libra there.
const MIDDLE = 4;
const PHOTOGRAPHED_MIDDLE = 'libra';
const signAt = (slot, middle) => SIGNS[(SIGNS.indexOf(middle) + slot - MIDDLE + 120) % 12];

// ---- layout ---------------------------------------------------------------
// All in pixels of the 4992 x 3328 background.
const HAND = {
  pivot: [4900, 1100], // the hand turns about a point off the right edge of the card
  scale: 1.3, // background pixels per pixel of the 2000-wide hand
  gap: 1.4, // the tip stops this many disc radii short of the disc's centre
  length: 4000, // the hand's picture, lengthened along its plain shaft, in its own pixels
};
// The Today card shows this window of the background across its width, 16:9.
const WINDOW = { x0: 400, y0: 0, w: 4000, h: 2250 };
// Figures: the area each takes, and where its middle sits. The top is found
// from the figure's own outline, as high as it goes without touching a disc.
const DIAL_FIG = { area: 1750 * 1200, cx: 2600, minTop: 620, clear: 1.1 };
const DIAL_FIG_BY_SIGN = {
  leo: { cx: 2700 },
  cancer: { cx: 2650, k: 0.92 },
  gemini: { cx: 2650 },
  scorpio: { cx: 2700 },
  sagittarius: { cx: 2700 },
  capricorn: { cx: 2700 },
};
const FLAT_FIG = { area: 2500 * 1700, cx: 2500, cy: 2130, clear: 1.08 };
const FLAT_FIG_BY_SIGN = {};
// The Moon sits on the outer edge of its sign's disc.
const MOON = { size: 1.15, offset: 0.8 };
// Which discs hold the reader's sign and the Moon, by how many signs the Moon
// is ahead of the reader's. Slots 1 to 7 are in view; the reader's sign keeps
// the middle whenever the Moon's disc is still in view from there.
function dialPlan(ahead) {
  if (ahead <= 6) { const own = Math.min(MIDDLE, 7 - ahead); return { own, moon: own + ahead }; }
  const behind = 12 - ahead, own = Math.max(MIDDLE, 1 + behind);
  return { own, moon: own - behind };
}

// ---- small tools ----------------------------------------------------------
const raw1 = (buf, w, h) => sharp(buf, { raw: { width: w, height: h, channels: 1 } });
const cached = async (name, make) => {
  if (!CACHE) return make();
  const file = path.join(CACHE, name);
  if (existsSync(file)) return readFileSync(file);
  const buf = await make(); writeFileSync(file, buf); return buf;
};

function components(mask, w, h, minArea) {
  const label = new Int32Array(w * h), stack = new Int32Array(w * h), out = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || label[s]) continue;
    const id = out.length + 1; let sp = 0, area = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, border = false;
    stack[sp++] = s; label[s] = id;
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p / w) | 0; area++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) border = true;
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = id; stack[sp++] = p + 1; }
      if (y > 0 && mask[p - w] && !label[p - w]) { label[p - w] = id; stack[sp++] = p - w; }
      if (y < h - 1 && mask[p + w] && !label[p + w]) { label[p + w] = id; stack[sp++] = p + w; }
    }
    out.push({ id, area, x0, x1, y0, y1, border });
  }
  return { label, all: out, comps: out.filter((c) => c.area >= minArea) };
}

// ---- cut-outs -------------------------------------------------------------
// A piece photographed on pure black: outside is the dark that reaches the
// frame, plus any large enclosed dark hole. Returns a trimmed RGBA PNG.
async function cutout(file, threshold = 18) {
  const meta = await sharp(file).metadata();
  const w = 1600, h = Math.round(meta.height * w / meta.width);
  const small = await sharp(file).resize(w, h).removeAlpha().raw().toBuffer();
  const dark = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) dark[i] = Math.max(small[i * 3], small[i * 3 + 1], small[i * 3 + 2]) <= threshold ? 1 : 0;
  const darkParts = components(dark, w, h, 0);
  const hole = w * h * 0.00012;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const c = darkParts.label[i] ? darkParts.all[darkParts.label[i] - 1] : null;
    solid[i] = c && (c.border || c.area > hole) ? 0 : 1;
  }
  // keep only sizeable pieces of the figure, and take the box from those
  const parts = components(solid, w, h, w * h * 0.0004);
  const keepIds = new Set(parts.comps.map((c) => c.id));
  const keep = Buffer.alloc(w * h);
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < w * h; i++) {
    if (!keepIds.has(parts.label[i])) continue;
    keep[i] = 255; const x = i % w, y = (i / w) | 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const k = meta.width / w, pad = 12;
  const alpha = await raw1(keep, w, h).resize(meta.width, meta.height, { kernel: 'cubic' }).blur(Math.max(0.6, k * 0.55)).extractChannel(0).raw().toBuffer();
  const box = { left: Math.max(0, Math.floor((minX - pad) * k)), top: Math.max(0, Math.floor((minY - pad) * k)) };
  box.width = Math.min(meta.width - box.left, Math.ceil((maxX - minX + 2 * pad) * k));
  box.height = Math.min(meta.height - box.top, Math.ceil((maxY - minY + 2 * pad) * k));
  const colour = await sharp(file).removeAlpha().extract(box).raw().toBuffer();
  const a = await raw1(alpha, meta.width, meta.height).extract(box).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.alloc(box.width * box.height * 4);
  for (let i = 0; i < box.width * box.height; i++) { rgba[i * 4] = colour[i * 3]; rgba[i * 4 + 1] = colour[i * 3 + 1]; rgba[i * 4 + 2] = colour[i * 3 + 2]; rgba[i * 4 + 3] = a[i]; }
  return sharp(rgba, { raw: { width: box.width, height: box.height, channels: 4 } }).png({ compressionLevel: 6 }).toBuffer();
}

// ---- the band of discs ----------------------------------------------------
// Disc pixels with the glyph holes filled, inside the component's box.
function filledMask(label, c) {
  const pad = 3, bw = c.x1 - c.x0 + 1 + 2 * pad, bh = c.y1 - c.y0 + 1 + 2 * pad, ox = c.x0 - pad, oy = c.y0 - pad;
  const seen = new Uint8Array(bw * bh), stack = new Int32Array(bw * bh); let sp = 0;
  const isDisc = (x, y) => { const gx = ox + x, gy = oy + y; return gx >= 0 && gy >= 0 && gx < W && gy < H && label[gy * W + gx] === c.id; };
  const push = (x, y) => { if (x < 0 || y < 0 || x >= bw || y >= bh) return; const k = y * bw + x; if (seen[k] || isDisc(x, y)) return; seen[k] = 1; stack[sp++] = k; };
  for (let x = 0; x < bw; x++) { push(x, 0); push(x, bh - 1); }
  for (let y = 0; y < bh; y++) { push(0, y); push(bw - 1, y); }
  while (sp) { const k = stack[--sp], x = k % bw, y = (k / bw) | 0; push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1); }
  const m = new Uint8Array(bw * bh);
  for (let i = 0; i < bw * bh; i++) m[i] = seen[i] ? 0 : 1;
  return { m, bw, bh, ox, oy };
}
function ellipseOf(f) {
  let n = 0, sx = 0, sy = 0;
  for (let y = 0; y < f.bh; y++) for (let x = 0; x < f.bw; x++) if (f.m[y * f.bw + x]) { n++; sx += x; sy += y; }
  const cx = sx / n, cy = sy / n; let xx = 0, yy = 0, xy = 0;
  for (let y = 0; y < f.bh; y++) for (let x = 0; x < f.bw; x++) if (f.m[y * f.bw + x]) { const dx = x - cx, dy = y - cy; xx += dx * dx; yy += dy * dy; xy += dx * dy; }
  xx /= n; yy /= n; xy /= n;
  const tr = xx + yy, det = xx * yy - xy * xy, d = Math.sqrt(Math.max(0, tr * tr / 4 - det));
  return { cx: cx + f.ox, cy: cy + f.oy, a: 2 * Math.sqrt(tr / 2 + d), b: 2 * Math.sqrt(tr / 2 - d), theta: 0.5 * Math.atan2(2 * xy, xx - yy), n };
}
// picture point -> the disc's own unit circle, for an ellipse (cx, cy, a, b, theta)
function toUnit(s, px, py) {
  const dx = px - s.cx, dy = py - s.cy, ct = Math.cos(s.theta), st = Math.sin(s.theta);
  return [(dx * ct + dy * st) / s.a, (-dx * st + dy * ct) / s.b];
}
function polyfit2(xs, ys) {
  const n = xs.length; let s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0;
  for (let i = 0; i < n; i++) { const x = xs[i], y = ys[i]; s1 += x; s2 += x * x; s3 += x * x * x; s4 += x * x * x * x; t0 += y; t1 += x * y; t2 += x * x * y; }
  const A = [[n, s1, s2, t0], [s1, s2, s3, t1], [s2, s3, s4, t2]];
  for (let i = 0; i < 3; i++) { let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const k = A[r][i] / A[i][i]; for (let c = i; c < 4; c++) A[r][c] -= k * A[i][c]; } }
  const c0 = A[0][3] / A[0][0], c1 = A[1][3] / A[1][1], c2 = A[2][3] / A[2][2];
  return (x) => c0 + c1 * x + c2 * x * x;
}

// Finds the ten discs. The seven whole ones give their own ellipse; the three
// cut by the frame take their shape from the others and are then fitted to the
// part of them that is in the picture.
function findSlots(P) {
  const bright = new Uint8Array(W * H), yMax = Math.round(H * 0.6);
  for (let y = 0; y < yMax; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, r = P[i * 3], g = P[i * 3 + 1], b = P[i * 3 + 2];
    bright[i] = Math.max(r, g, b) > 46 && Math.min(r, g, b) > 25 ? 1 : 0;
  }
  const { label, comps } = components(bright, W, H, 26000);
  const discs = [];
  for (const c of comps) {
    const f = filledMask(label, c), e = ellipseOf(f);
    const fill = e.n / ((c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1));
    const edge = c.x0 <= 2 || c.x1 >= W - 3 || c.y0 <= 2;
    if (e.a > 330 || e.a < 120) continue;
    if (!edge && (fill < 0.7 || fill > 0.86)) continue;
    discs.push({ f, e, edge });
  }
  discs.sort((p, q) => p.e.cx - q.e.cx);
  if (discs.length !== 10) throw new Error(`expected 10 discs on the background, found ${discs.length}`);
  discs.forEach((d, i) => { d.slot = i; });
  const median = (list) => list.map((a) => { a.sort((p, q) => p - q); return a[Math.floor(a.length * 0.6)] || 0; });
  const S = [];
  for (const d of discs.filter((q) => !q.edge)) {
    const { n: _n, ...e } = d.e, f = d.f, med = [[], [], []];
    for (let y = 0; y < f.bh; y += 3) for (let x = 0; x < f.bw; x += 3) if (f.m[y * f.bw + x]) { const i = ((f.oy + y) * W + f.ox + x) * 3; med[0].push(P[i]); med[1].push(P[i + 1]); med[2].push(P[i + 2]); }
    S.push({ slot: d.slot, ...e, M: median(med) });
  }
  const idx = S.map((s) => s.slot), fit = (key) => polyfit2(idx, S.map((s) => s[key]));
  const F = { cx: fit('cx'), cy: fit('cy'), a: fit('a'), b: fit('b') };
  const c2 = polyfit2(idx, S.map((s) => Math.cos(2 * s.theta))), s2 = polyfit2(idx, S.map((s) => Math.sin(2 * s.theta)));
  for (const d of discs.filter((q) => q.edge)) {
    const slot = d.slot, f = d.f;
    const base = { slot, cx: F.cx(slot), cy: F.cy(slot), a: F.a(slot), b: F.b(slot), theta: 0.5 * Math.atan2(s2(slot), c2(slot)) };
    const iou = (t) => { let inter = 0, uni = 0; for (let y = 0; y < f.bh; y += 3) for (let x = 0; x < f.bw; x += 3) { const [ux, uy] = toUnit(t, f.ox + x, f.oy + y); const e = ux * ux + uy * uy <= 1 ? 1 : 0, m = f.m[y * f.bw + x]; inter += e & m; uni += e | m; } return inter / Math.max(1, uni); };
    let best = { score: -1 };
    for (const k of [0.94, 0.97, 1, 1.03, 1.06]) for (let dy = -90; dy <= 90; dy += 6) for (let dx = -90; dx <= 90; dx += 6) {
      const t = { ...base, cx: base.cx + dx, cy: base.cy + dy, a: base.a * k, b: base.b * k }, sc = iou(t);
      if (sc > best.score) best = { score: sc, t };
    }
    const s = best.t, med = [[], [], []];
    for (let y = Math.max(0, Math.round(s.cy - s.a)); y < Math.min(H, s.cy + s.a); y += 3) for (let x = Math.max(0, Math.round(s.cx - s.a)); x < Math.min(W, s.cx + s.a); x += 3) { const [ux, uy] = toUnit(s, x, y); if (ux * ux + uy * uy < 0.6) { const i = (y * W + x) * 3; med[0].push(P[i]); med[1].push(P[i + 1]); med[2].push(P[i + 2]); } }
    S.push({ ...s, M: median(med) });
  }
  return S.sort((p, q) => p.slot - q.slot);
}

// The icon's disc: centre 511.5, radius 471.5 of 1024; its glyph is the dark part.
const ICON_C = 511.5 / 1024, ICON_R = 471.5 / 1024, ICON_SIZE = 512;
async function iconGlyph(sign) {
  const { data } = await sharp(path.join(ICONS, sign + '.png')).resize(ICON_SIZE, ICON_SIZE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const g = new Float32Array(ICON_SIZE * ICON_SIZE);
  for (let i = 0; i < g.length; i++) {
    const a = data[i * 4 + 3] / 255, l = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
    g[i] = a > 0.5 ? Math.min(1, Math.max(0, (150 - l) / 90)) : 0;
  }
  return g;
}
function sampleIcon(g, ux, uy) {
  const x = (ICON_C + ICON_R * ux) * ICON_SIZE - 0.5, y = (ICON_C + ICON_R * uy) * ICON_SIZE - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= ICON_SIZE - 1 || y0 >= ICON_SIZE - 1) return 0;
  const fx = x - x0, fy = y - y0, i = y0 * ICON_SIZE + x0;
  return g[i] * (1 - fx) * (1 - fy) + g[i + 1] * fx * (1 - fy) + g[i + ICON_SIZE] * (1 - fx) * fy + g[i + ICON_SIZE + 1] * fx * fy;
}

// Per disc: how the photograph lit it (each pixel over the disc's median), with
// the photographed glyph filled in from the paint around it.
async function discLight(P, S) {
  const patches = [];
  const SOFT = { 0: 2.5, 7: 1.6, 8: 3.2, 9: 5 }; // where the photograph is out of focus the new glyph is too
  for (const s of S) {
    const R = Math.ceil(s.a * 1.12), x0 = Math.max(0, Math.round(s.cx) - R), y0 = Math.max(0, Math.round(s.cy) - R), x1 = Math.min(W, Math.round(s.cx) + R), y1 = Math.min(H, Math.round(s.cy) + R);
    const bw = x1 - x0, bh = y1 - y0, n = bw * bh;
    const inside = new Float32Array(n), valid = new Uint8Array(n), sh = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    const Ml = lum(s.M);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const [ux, uy] = toUnit(s, x0 + x, y0 + y), r = Math.sqrt(ux * ux + uy * uy), j = y * bw + x, i = ((y0 + y) * W + x0 + x) * 3;
      inside[j] = r;
      valid[j] = r < 1.04 && lum([P[i], P[i + 1], P[i + 2]]) > Ml * 0.62 ? 1 : 0;
      for (let c = 0; c < 3; c++) sh[c][j] = P[i + c] / Math.max(1, s.M[c]);
    }
    const hole = new Uint8Array(n);
    for (let j = 0; j < n; j++) hole[j] = inside[j] < 0.9 && !valid[j] ? 255 : 0;
    const grown = await raw1(Buffer.from(hole), bw, bh).blur(Math.max(1.2, s.a * 0.022)).extractChannel(0).raw().toBuffer();
    const keep = new Uint8Array(n);
    for (let j = 0; j < n; j++) keep[j] = inside[j] < 0.9 ? (grown[j] > 18 ? 0 : 255) : 255;
    const sig = Math.max(4, s.a * 0.11), filled = [];
    const kb = await raw1(Buffer.from(keep), bw, bh).blur(sig).extractChannel(0).raw().toBuffer();
    for (let c = 0; c < 3; c++) {
      const src = Buffer.alloc(n);
      for (let j = 0; j < n; j++) src[j] = keep[j] ? Math.max(0, Math.min(255, Math.round(sh[c][j] * 160))) : 0;
      const sb = await raw1(src, bw, bh).blur(sig).extractChannel(0).raw().toBuffer();
      const out = new Float32Array(n);
      for (let j = 0; j < n; j++) out[j] = keep[j] ? sh[c][j] : (kb[j] > 2 ? (sb[j] / kb[j]) * (255 / 160) : 1);
      filled.push(out);
    }
    patches.push({ s, x0, y0, bw, bh, inside, filled, soft: SOFT[s.slot] || 0 });
  }
  return patches;
}

// The background with `middle` on the middle disc and its neighbours either side.
async function paintRun(P, patches, tone, icons, middle) {
  const out = Buffer.from(P);
  for (const p of patches) {
    const { s, x0, y0, bw, bh, inside, filled } = p, n = bw * bh;
    const sign = signAt(s.slot, middle), T = rgb(HUE[sign]).map((v, c) => v * tone.k[c] * tone.exposure[s.slot]), g = icons[sign];
    const ga = Buffer.alloc(n);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (inside[y * bw + x] > 1) continue; let acc = 0;
      for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) { const [ux, uy] = toUnit(s, x0 + x + (sx + 0.5) / 3 - 0.5, y0 + y + (sy + 0.5) / 3 - 0.5); acc += sampleIcon(g, ux, uy); }
      ga[y * bw + x] = Math.round(255 * acc / 9);
    }
    const gs = await raw1(ga, bw, bh).blur(0.8 + p.soft).extractChannel(0).raw().toBuffer();
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const j = y * bw + x, r = inside[j]; if (r > 1.1) continue;
      const m = r < 1.03 ? 1 : Math.max(0, (1.1 - r) / 0.07), i = ((y0 + y) * W + x0 + x) * 3, a = (gs[j] / 255) * 0.94;
      for (let c = 0; c < 3; c++) {
        const v = filled[c][j] * T[c] * (1 - a) + (14 + 6 * filled[c][j]) * a;
        out[i + c] = Math.max(0, Math.min(255, Math.round(P[i + c] * (1 - m) + v * m)));
      }
    }
  }
  return sharp(out, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 2 }).toBuffer();
}

// ---- compositing ----------------------------------------------------------
// An overlay may stick out of the canvas; sharp wants it cut to fit first.
async function fitted(layers, cw, ch) {
  const out = [];
  for (const l of layers) {
    const m = await sharp(l.input).metadata(); let left = Math.round(l.left), top = Math.round(l.top);
    const ex = { left: 0, top: 0, width: m.width, height: m.height };
    if (left < 0) { ex.left = -left; ex.width += left; left = 0; }
    if (top < 0) { ex.top = -top; ex.height += top; top = 0; }
    if (left + ex.width > cw) ex.width = cw - left;
    if (top + ex.height > ch) ex.height = ch - top;
    if (ex.width <= 0 || ex.height <= 0) continue;
    out.push({ input: await sharp(l.input).extract(ex).toBuffer(), left, top });
  }
  return out;
}
// A soft black shadow of an RGBA picture, as an overlay with its offset.
async function shadowOf(png, sigma, dx, dy, opacity) {
  const pad = Math.ceil(sigma * 3);
  const a = await sharp(png).extractChannel(3).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0 } }).blur(sigma).linear(opacity, 0).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = a.info, rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) rgba[i * 4 + 3] = a.data[i];
  return { input: await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer(), left: dx - pad, top: dy - pad };
}
// A figure's outline as points, at the width it is drawn.
async function outlineOf(figPng, width) {
  const mw = 160, m = await sharp(figPng).metadata(), mh = Math.round(mw * m.height / m.width);
  const a = await sharp(figPng).extractChannel(3).resize(mw, mh).raw().toBuffer();
  const k = width / mw, pts = [];
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) if (a[y * mw + x] > 110) pts.push([x * k, y * k]);
  return pts;
}
// Whether the figure, with its corner at (left, top), touches no disc and nothing else it must keep out of.
function clears(pts, left, top, S, clear, blocked = () => false) {
  for (const [x, y] of pts) {
    if (blocked(left + x, top + y)) return false;
    for (const s of S) { const [ux, uy] = toUnit(s, left + x, top + y); if (ux * ux + uy * uy < clear * clear) return false; }
  }
  return true;
}
// The highest place a figure can sit under the band.
function tuckUnder(pts, left, S, clear, minTop, blocked) {
  for (let top = minTop; top < H; top += 10) if (clears(pts, left, top, S, clear, blocked)) return top;
  throw new Error('no room for the figure under the band');
}

// ---- run ------------------------------------------------------------------
const pct = (v) => Math.round(v * 10000) / 100;
(async () => {
  const master = (name) => { const f = path.join(MASTERS, name); if (!existsSync(f)) throw new Error(`missing ${f}`); return f; };

  // 1. the background, with and without its hand, at the working size
  const withHand = await sharp(master('plate.png')).resize(W, H, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  const bare = await (async () => {
    // only the hand's own region comes from the hand-free picture; the rest stays the approved photograph
    const x0 = Math.round(0.68 * W), y0 = Math.round(0.17 * H), y1 = Math.round(0.82 * H);
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${x0}" y="${y0}" width="${W - x0 + 200}" height="${y1 - y0}" fill="#fff"/></svg>`);
    const soft = await sharp({ create: { width: W, height: H, channels: 3, background: '#000' } }).composite([{ input: svg }]).png({ compressionLevel: 1 }).toBuffer()
      .then((b) => sharp(b).blur(35).extractChannel(0).raw().toBuffer());
    const patch = await sharp(master('plate-nohand.png')).resize(W, H, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
    const out = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) { const t = soft[i] / 255; for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(withHand[i * 3 + c] * (1 - t) + patch[i * 3 + c] * t); }
    return out;
  })();

  // 2. the discs, and how the photograph renders the brand hues
  const S = findSlots(withHand);
  const known = S.filter((s) => s.slot >= 1 && s.slot <= 7);
  const k = [0, 1, 2].map((c) => known.map((s) => { const h = rgb(HUE[signAt(s.slot, PHOTOGRAPHED_MIDDLE)]); return (s.M[c] / h[c]) / (lum(s.M) / lum(h)); }).sort((p, q) => p - q)[3]);
  const meanHueLum = SIGNS.reduce((t, s) => t + lum(rgb(HUE[s]).map((v, c) => v * k[c])), 0) / 12;
  const exposure = S.map((s) => (s.slot >= 1 && s.slot <= 7 ? lum(s.M) / lum(rgb(HUE[signAt(s.slot, PHOTOGRAPHED_MIDDLE)]).map((v, c) => v * k[c])) : lum(s.M) / meanHueLum));
  const tone = { k, exposure };
  console.log('discs', S.map((s) => `${s.slot}:${Math.round(s.cx)},${Math.round(s.cy)}`).join(' '));
  console.log('white balance', k.map((v) => v.toFixed(3)).join(' '), 'exposure', exposure.map((v) => v.toFixed(2)).join(' '));

  // 3. the twelve backgrounds
  let patches = null, icons = null;
  const plate = (sign) => cached(`bare-${sign}.png`, async () => {
    if (!patches) { patches = await discLight(bare, S); icons = {}; for (const s of SIGNS) icons[s] = await iconGlyph(s); }
    console.log('painting the background for', sign);
    return paintRun(bare, patches, tone, icons, sign);
  });

  // 4. the cut-outs
  const cut = {};
  for (const name of [...SIGNS, 'hand', 'moon']) cut[name] = await cached(`cut-${name}.png`, () => cutout(master(SIGNS.includes(name) ? `fig-${name}.png` : `${name}.png`)));

  // 5. the hand, 2000 wide, lengthened along its plain shaft so its far end never shows
  const hand2000 = await sharp(cut.hand).resize(2000).png().toBuffer();
  const hm = await sharp(hand2000).metadata();
  const handLong = await sharp({ create: { width: HAND.length, height: hm.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    { input: await sharp(hand2000).extract({ left: 0, top: 0, width: 1700, height: hm.height }).toBuffer(), left: 0, top: 0 },
    { input: await sharp(hand2000).extract({ left: 1700, top: 0, width: 290, height: hm.height }).resize(HAND.length - 1700, hm.height, { fit: 'fill' }).toBuffer(), left: 1700, top: 0 },
  ]).png().toBuffer();
  const ha = await sharp(handLong).extractChannel(3).raw().toBuffer();
  let tipX = HAND.length; let axisSum = 0, axisN = 0;
  for (let y = 0; y < hm.height; y++) for (let x = 0; x < 1000; x++) if (ha[y * HAND.length + x] > 40) { if (x < tipX) tipX = x; if (x >= 400) { axisSum += y; axisN++; } }
  const axisY = axisSum / axisN;
  const HS = HAND.scale, handW = HAND.length * HS, handH = hm.height * HS;
  // where the hand rests for a disc: the distance from the pivot to its tip, and its turn (clockwise, from pointing left)
  const rest = (s) => {
    const dx = s.cx - HAND.pivot[0], dy = s.cy - HAND.pivot[1];
    return { reach: Math.hypot(dx, dy) - HAND.gap * s.a, turn: Math.atan2(dy, dx) * 180 / Math.PI + 180 };
  };

  // The hand at rest on a disc, as a region the dial's figures keep out of:
  // wide around the arrowhead and, where asked, narrow along the shaft.
  const restingHand = (slot, shaft) => {
    const r = rest(S[slot]), t = r.turn * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t); // from the tip towards the pivot
    const tip = [HAND.pivot[0] - ux * r.reach, HAND.pivot[1] - uy * r.reach];
    return (x, y) => {
      const along = (x - tip[0]) * ux + (y - tip[1]) * uy, across = Math.abs(-(x - tip[0]) * uy + (y - tip[1]) * ux);
      if (along < -60 * HS) return false;
      if (along < 330 * HS) return across < 165 * HS;
      return shaft && across < 55 * HS;
    };
  };

  // 6. the flat paintings
  const flatSheet = [];
  const figSize = (png, area, kx = 1) => sharp(png).metadata().then((m) => { const w = Math.sqrt(area * m.width / m.height) * kx; return { w, h: w * m.height / m.width }; });
  // the hand at rest on the middle disc, turned about the pivot: the same in every flat picture
  const restingHandLayers = await (async () => {
    const r = rest(S[MIDDLE]);
    const side = Math.ceil(r.reach + tipX * HS + 40), canvas = 2 * side;
    const scaled = await sharp(handLong).resize(Math.round(handW), Math.round(handH)).png().toBuffer();
    const cutW = Math.min(Math.round(handW), Math.round(r.reach + tipX * HS) + side);
    const laid = await sharp({ create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: await sharp(scaled).extract({ left: 0, top: 0, width: cutW, height: Math.round(handH) }).toBuffer(), left: Math.round(side - r.reach - tipX * HS), top: Math.round(side - axisY * HS) }]).png().toBuffer();
    const turned = await sharp(laid).rotate(r.turn, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const tm = await sharp(turned).metadata(), left = HAND.pivot[0] - tm.width / 2, top = HAND.pivot[1] - tm.height / 2;
    const shadow = await shadowOf(turned, 14, 12, 22, 0.7);
    return [{ input: shadow.input, left: left + shadow.left, top: top + shadow.top }, { input: turned, left, top }];
  })();
  // background, hand, then the figure over its two cast shadows (k scales the shadows with the figure)
  const compose = async (base, fig, fx, top, k) => {
    const far = await shadowOf(fig, 46 * k, 34 * k, 52 * k, 0.62), near = await shadowOf(fig, 12 * k, 10 * k, 16 * k, 0.7);
    return sharp(base).composite(await fitted([
      ...restingHandLayers,
      { input: far.input, left: fx + far.left, top: top + far.top }, { input: near.input, left: fx + near.left, top: top + near.top },
      { input: fig, left: fx, top },
    ], W, H)).png({ compressionLevel: 2 }).toBuffer();
  };
  for (const sign of SIGNS) {
    const base = await plate(sign);
    // the figure
    const f = { ...FLAT_FIG, ...(FLAT_FIG_BY_SIGN[sign] || {}) }, size = await figSize(cut[sign], f.area, f.k);
    const fig = await sharp(cut[sign]).resize(Math.round(size.w), Math.round(size.h), { kernel: 'lanczos3' }).png().toBuffer();
    const fx = f.cx - size.w / 2;
    const top = Math.max(f.cy - size.h / 2, tuckUnder(await outlineOf(fig, size.w), fx, S, f.clear, 600));
    const full = await compose(base, fig, fx, top, 1);
    await sharp(full).resize(1200, 800).webp({ quality: 84, effort: 6 }).toFile(path.join(ART_OUT, `${sign}-1200.webp`));
    await sharp(full).resize(720, 480).webp({ quality: 80, effort: 6 }).toFile(path.join(ART_OUT, `${sign}-720.webp`));
    if (CHECK) flatSheet.push(await sharp(full).resize(900, 600).toBuffer());
    console.log('flat', sign);
  }

  // 7. the dial's layers
  const wx = (x) => pct((x - WINDOW.x0) / WINDOW.w), wy = (y) => pct((y - WINDOW.y0) / WINDOW.h);
  const ww = (v) => pct(v / WINDOW.w), wh = (v) => pct(v / WINDOW.h);
  const data = { signs: SIGNS, middle: MIDDLE, plan: [], hand: { width: ww(handW), height: wh(handH), top: wy(HAND.pivot[1] - axisY * HS), originY: pct(axisY / hm.height), rest: {} }, moon: {}, figures: {} };
  for (let ahead = 0; ahead < 12; ahead++) { const p = dialPlan(ahead); data.plan.push([p.own, p.moon]); }
  for (const s of S.filter((q) => q.slot >= 1 && q.slot <= 7)) {
    const r = rest(s), tipAt = r.reach + tipX * HS; // pivot to the picture's left edge
    data.hand.rest[s.slot] = { left: wx(HAND.pivot[0] - tipAt), originX: pct(tipAt / handW), turn: Math.round(r.turn * 100) / 100 };
    // the Moon: on the disc's outer edge; on the last disc, which touches the top of the picture, on its left edge
    const last = s.slot === 7, dir = s.theta + (last ? -Math.PI / 2 : 0), away = (last ? s.a : s.b) * MOON.offset, size = s.b * MOON.size;
    const mx = s.cx + Math.sin(dir) * away, my = s.cy - Math.cos(dir) * away;
    data.moon[s.slot] = { left: wx(mx - size / 2), top: wy(my - size / 2), width: ww(size), height: wh(size) };
  }
  for (const sign of SIGNS) {
    const bg = await plate(sign);
    await sharp(bg).extract({ left: WINDOW.x0, top: WINDOW.y0, width: WINDOW.w, height: WINDOW.h }).resize(1200, 675).webp({ quality: 80, effort: 6 }).toFile(path.join(DIAL_OUT, `plate-${sign}.webp`));
    const f = { ...DIAL_FIG, ...(DIAL_FIG_BY_SIGN[sign] || {}) }, size = await figSize(cut[sign], f.area, f.k);
    const fig = await sharp(cut[sign]).resize(Math.round(size.w), Math.round(size.h), { kernel: 'lanczos3' }).png().toBuffer();
    // Under the band, clear of the hand when it rests on the middle disc. When the Moon is far enough
    // ahead that the reader's sign sits left of the middle, the figure steps right, out of the arrowhead's way.
    const pts = await outlineOf(fig, size.w), left0 = f.cx - size.w / 2;
    const top = tuckUnder(pts, left0, S, f.clear, f.minTop, restingHand(MIDDLE, true));
    const shift = {};
    for (const slot of [1, 2, 3]) {
      const head = restingHand(slot, false), most = WINDOW.x0 + WINDOW.w + 120 - size.w - left0;
      let by = 0;
      while (by < most && !clears(pts, left0 + by, top, S, f.clear, head)) by += 40;
      if (by > 0 && by < most) shift[slot] = ww(by);
    }
    // figure and its cast shadow in one picture, with room for the shadow
    const pad = { l: 40, t: 30, r: 170, b: 190 }, fw = Math.round(size.w) + pad.l + pad.r, fh = Math.round(size.h) + pad.t + pad.b;
    const far = await shadowOf(fig, 32, 24, 36, 0.62), near = await shadowOf(fig, 9, 7, 11, 0.7);
    const withShadow = await sharp({ create: { width: fw, height: fh, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(await fitted([
      { input: far.input, left: pad.l + far.left, top: pad.t + far.top }, { input: near.input, left: pad.l + near.left, top: pad.t + near.top }, { input: fig, left: pad.l, top: pad.t },
    ], fw, fh)).png().toBuffer();
    // the same scene as one picture, hand on the middle disc, for cards that do not move
    await sharp(await compose(bg, fig, left0, top, 0.7)).extract({ left: WINDOW.x0, top: WINDOW.y0, width: WINDOW.w, height: WINDOW.h }).resize(720, 405).webp({ quality: 80, effort: 6 }).toFile(path.join(DIAL_OUT, `card-${sign}-720.webp`));
    const outW = Math.round(fw * 1200 / WINDOW.w);
    await sharp(withShadow).resize(outW).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toFile(path.join(DIAL_OUT, `fig-${sign}.webp`));
    data.figures[sign] = { left: wx(left0 - pad.l), top: wy(top - pad.t), width: ww(fw), height: wh(fh), shift };
    console.log('dial', sign, 'figure top', top);
  }
  await sharp(handLong).resize(Math.round(handW * 1200 / WINDOW.w)).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(path.join(DIAL_OUT, 'hand.webp'));
  await sharp(cut.moon).resize(132, 132, { fit: 'fill' }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toFile(path.join(DIAL_OUT, 'moon.webp'));
  writeFileSync(DATA_OUT, JSON.stringify(data, null, 2) + '\n');

  if (CHECK) {
    await sharp({ create: { width: 3600, height: 1800, channels: 3, background: '#000' } })
      .composite(flatSheet.map((input, i) => ({ input, left: (i % 4) * 900, top: Math.floor(i / 4) * 600 }))).jpeg({ quality: 84 }).toFile(path.join(CHECK, 'flat.jpg'));
  }
  console.log('wrote', path.relative(ROOT, DATA_OUT));
})().catch((error) => { console.error(error); process.exit(1); });
