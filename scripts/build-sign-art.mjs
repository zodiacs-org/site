#!/usr/bin/env node
// The twelve sign paintings.
//
//   node scripts/build-sign-art.mjs --masters <dir> [--cache <dir>] [--check <dir>]
//
// Every sign's picture is put together here from two photographed pieces: one
// clock-face background, with its own clock hand, and that sign's sculpted
// figure. <dir> holds the generated originals (never committed;
// docs/platform/zodiacs-ai/CARD-ART.md names each one's source):
//
//   plate.png          the clock face with its band of ten discs and its hand
//   fig-<sign>.png     each figure, alone on black (twelve)
//
// It writes
//   public/assets/sign-art/<sign>-{720,1200}.webp   the painting
//   public/assets/sign-card/<sign>-720.webp         a closer cut of the same scene, for the phone cards
//   public/assets/sign-card/<sign>-dial-900.webp    that card's clock face alone, with spare picture round it
//   public/assets/sign-card/<sign>-figure-720.webp  that card's figure and shadows on a clear ground
//
// The discs are not the photograph's own: each keeps its photographed light
// (gloss, edge shading, focus) and is repainted with the brand hue and the
// canonical glyph of the sign that sits there, so twelve backgrounds come from
// one picture, each with its own sign on the middle disc.
//
// The last two are the phone card in two layers, for the pages where the
// clock face turns under the figure as the page scrolls
// (src/lib/sign-card-glide.mjs has the numbers and the CSS). Laid one on the
// other they make the still card. Before writing them the script checks that
// the turn shows no edge of the picture on any card shape, and that no disc
// passes under a figure at any point of the turn.
//
// libvips output, so the pictures are not in the drift job. Run
// scripts/build-sign-art-avif.mjs afterwards for the AVIF copies. --cache keeps
// the painted backgrounds and cut-outs between runs; --check writes contact
// sheets to look at.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SIGN_ART_SIZE, SIGN_CARD_CROP, SIGN_CARD_DIAL, SIGN_CARD_WINDOW } from '../src/lib/sign-card-glide.mjs';

sharp.cache(false);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const MASTERS = arg('--masters');
const CACHE = arg('--cache');
const CHECK = arg('--check');
if (!MASTERS) { console.error('usage: node scripts/build-sign-art.mjs --masters <dir> [--cache <dir>] [--check <dir>]'); process.exit(1); }
for (const dir of [CACHE, CHECK]) if (dir) mkdirSync(dir, { recursive: true });

const ICONS = path.join(ROOT, 'public/assets/sdk/zodiac-icons/circle');
const ART_OUT = path.join(ROOT, 'public/assets/sign-art');
const CARD_OUT = path.join(ROOT, 'public/assets/sign-card');
mkdirSync(CARD_OUT, { recursive: true });

const { w: W, h: H } = SIGN_ART_SIZE; // the working size of the background
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const HUE = { aries: '#DE8E79', taurus: '#B9D4BE', gemini: '#B29DD0', cancer: '#B6D4E4', leo: '#E0A9B4', virgo: '#B7D9B0', libra: '#D3A9DE', scorpio: '#B9DCE8', sagittarius: '#E0B080', capricorn: '#C0DEA8', aquarius: '#AE8FC9', pisces: '#A9D4C4' };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// The background as photographed shows ten discs, slots 0 to 9 from the left;
// slot 4 is the middle one, and the photograph has Libra there.
// The ceiling of the 720px painting, in bytes (see phonePainting below).
const PHONE_PAINTING_MAX_BYTES = 33_000;
const MIDDLE = 4;
const PHOTOGRAPHED_MIDDLE = 'libra';
const signAt = (slot, middle) => SIGNS[(SIGNS.indexOf(middle) + slot - MIDDLE + 120) % 12];

// ---- layout ---------------------------------------------------------------
// All in pixels of the 4992 x 3328 background.
// Figures: the area each takes, and where its middle sits. A figure never
// touches a disc: it is lowered until its own outline is clear of the band.
const FLAT_FIG = { area: 2500 * 1700, cx: 2500, cy: 2130, clear: 1.08 };
const FLAT_FIG_BY_SIGN = {};
// The phone cards show a closer cut of the background, 3:2, with the figure
// tucked up under the band so a short, wide card still holds both.
const CARD = SIGN_CARD_CROP;
const DIAL = SIGN_CARD_DIAL;
const CARD_FIG = { area: 2150 * 1460, cx: 2650, minTop: 930, clear: 1.08 };
const CARD_FIG_BY_SIGN = {};
// The photographed hand's arrowhead, which the card's figures keep out of:
// its tip, the way it runs, and how far along and across it reaches.
const ARROWHEAD = { tip: [3619, 707], along: [0.74, 0.673], length: 520, half: 200 };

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

// ---- the turning dial -----------------------------------------------------
// The circle the discs' middles lie on (a least-squares fit): the dial turns
// about its centre, so every disc keeps to the band as it moves.
function bandCircle(S) {
  const M = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const s of S) {
    const row = [s.cx, s.cy, 1], z = -(s.cx * s.cx + s.cy * s.cy);
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) M[i][j] += row[i] * row[j]; M[i][3] += row[i] * z; }
  }
  for (let i = 0; i < 3; i++) { let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c]; } }
  const [d, e, f] = [0, 1, 2].map((i) => M[i][3] / M[i][i]);
  const cx = -d / 2, cy = -e / 2;
  return { cx, cy, r: Math.sqrt(cx * cx + cy * cy - f) };
}
// A point of the background turned `deg` degrees clockwise about the dial's centre.
function turned([x, y], deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), [ox, oy] = DIAL.centre;
  return [ox + (x - ox) * c - (y - oy) * s, oy + (x - ox) * s + (y - oy) * c];
}
const turnSteps = () => Array.from({ length: Math.round(DIAL.turn / 0.05) + 1 }, (_, i) => Math.min(DIAL.turn, i * 0.05));
// Every card shape shows only picture while the dial turns. The card's art is
// the still's cut at `cover` and 30% down (src/lib/sign-card-glide.mjs); its
// top corners must find the dial under them at every point of the turn, and
// its bottom corners, where the picture has already faded, must still be over
// the dial's width.
function checkDialMargins() {
  const SAFE = 16;
  for (let ratio = SIGN_CARD_WINDOW.minRatio; ratio <= SIGN_CARD_WINDOW.maxRatio + 1e-9; ratio += 0.01) {
    const h = ratio * CARD.w, top = CARD.y0 + 0.3 * (CARD.h - h), bottom = top + h;
    if (top < DIAL.y0 || bottom > DIAL.y0 + DIAL.h) throw new Error(`the dial does not cover a card of ratio ${ratio.toFixed(2)} at rest`);
    for (const deg of turnSteps()) {
      for (const [x, y] of [[CARD.x0, top], [CARD.x0 + CARD.w, top], [CARD.x0, bottom], [CARD.x0 + CARD.w, bottom]]) {
        const [u, v] = turned([x, y], -deg);
        const inside = u >= DIAL.x0 + SAFE && u <= DIAL.x0 + DIAL.w - SAFE && (y === bottom || (v >= Math.max(top, DIAL.y0) - 0.5 && v <= bottom));
        if (!inside) throw new Error(`a turn of ${deg.toFixed(2)} degrees shows the dial's edge on a card of ratio ${ratio.toFixed(2)} (${Math.round(u)}, ${Math.round(v)})`);
      }
    }
  }
}

// ---- run ------------------------------------------------------------------
(async () => {
  const master = (name) => { const f = path.join(MASTERS, name); if (!existsSync(f)) throw new Error(`missing ${f}`); return f; };

  // 1. the background at the working size
  const photo = await sharp(master('plate.png')).resize(W, H, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();

  // 2. the discs, and how the photograph renders the brand hues
  const S = findSlots(photo);
  const known = S.filter((s) => s.slot >= 1 && s.slot <= 7);
  const k = [0, 1, 2].map((c) => known.map((s) => { const h = rgb(HUE[signAt(s.slot, PHOTOGRAPHED_MIDDLE)]); return (s.M[c] / h[c]) / (lum(s.M) / lum(h)); }).sort((p, q) => p - q)[3]);
  const meanHueLum = SIGNS.reduce((t, s) => t + lum(rgb(HUE[s]).map((v, c) => v * k[c])), 0) / 12;
  const exposure = S.map((s) => (s.slot >= 1 && s.slot <= 7 ? lum(s.M) / lum(rgb(HUE[signAt(s.slot, PHOTOGRAPHED_MIDDLE)]).map((v, c) => v * k[c])) : lum(s.M) / meanHueLum));
  const tone = { k, exposure };
  console.log('discs', S.map((s) => `${s.slot}:${Math.round(s.cx)},${Math.round(s.cy)}`).join(' '));
  console.log('white balance', k.map((v) => v.toFixed(3)).join(' '), 'exposure', exposure.map((v) => v.toFixed(2)).join(' '));

  // The dial turns about the band's centre as src/lib/sign-card-glide.mjs has
  // it; the photograph must still agree, and the turn must stay in the picture.
  const band = bandCircle(S);
  console.log('band circle', Math.round(band.cx), Math.round(band.cy), 'radius', Math.round(band.r));
  if (Math.hypot(band.cx - DIAL.centre[0], band.cy - DIAL.centre[1]) > 25) {
    throw new Error(`the band's centre is now ${Math.round(band.cx)}, ${Math.round(band.cy)}; update SIGN_CARD_DIAL.centre in src/lib/sign-card-glide.mjs`);
  }
  checkDialMargins();

  // 3. the twelve backgrounds, each with its own sign on the middle disc
  let patches = null, icons = null;
  const plate = (sign) => cached(`plate-${sign}.png`, async () => {
    if (!patches) { patches = await discLight(photo, S); icons = {}; for (const s of SIGNS) icons[s] = await iconGlyph(s); }
    console.log('painting the background for', sign);
    return paintRun(photo, patches, tone, icons, sign);
  });

  // 4. the figures' cut-outs
  const cut = {};
  for (const sign of SIGNS) cut[sign] = await cached(`cut-${sign}.png`, () => cutout(master(`fig-${sign}.png`)));

  const figSize = (png, area, kx = 1) => sharp(png).metadata().then((m) => { const w = Math.sqrt(area * m.width / m.height) * kx; return { w, h: w * m.height / m.width }; });
  // the figure over its two cast shadows, as overlays placed on the background (k scales the shadows with the figure)
  const figureLayers = async (fig, fx, top, k) => {
    const far = await shadowOf(fig, 46 * k, 34 * k, 52 * k, 0.62), near = await shadowOf(fig, 12 * k, 10 * k, 16 * k, 0.7);
    return [
      { input: far.input, left: fx + far.left, top: top + far.top }, { input: near.input, left: fx + near.left, top: top + near.top },
      { input: fig, left: fx, top },
    ];
  };
  const compose = async (base, fig, fx, top, k) => sharp(base).composite(await fitted(await figureLayers(fig, fx, top, k), W, H)).png({ compressionLevel: 2 }).toBuffer();
  // the same overlays on a clear ground, cut to the phone card
  const figureOnly = async (fig, fx, top, k) => {
    const layers = (await figureLayers(fig, fx, top, k)).map((l) => ({ ...l, left: l.left - CARD.x0, top: l.top - CARD.y0 }));
    return sharp({ create: { width: CARD.w, height: CARD.h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(await fitted(layers, CARD.w, CARD.h)).png({ compressionLevel: 2 }).toBuffer();
  };
  const DIAL_PX = { w: Math.round(720 * DIAL.w / CARD.w), h: Math.round(720 * DIAL.h / CARD.w) };
  const arrowhead = (x, y) => {
    const dx = x - ARROWHEAD.tip[0], dy = y - ARROWHEAD.tip[1];
    const along = dx * ARROWHEAD.along[0] + dy * ARROWHEAD.along[1], across = Math.abs(-dx * ARROWHEAD.along[1] + dy * ARROWHEAD.along[0]);
    return along > -80 && along < ARROWHEAD.length && across < ARROWHEAD.half;
  };

  // The 720px painting is the first picture a phone paints on the sign's guide
  // and on its horoscope pages, so its weight is those pages' loading time. On
  // the slow connection the Lighthouse gate measures, /horoscopes/aries/ paints
  // it as fast as it did the earlier painting (25 KB) up to 33 KB, and from 34
  // KB the picture costs a further round trip (2.11 s became 2.55 s at 46 KB,
  // past the 2.50 s gate). So the file is held under PHONE_PAINTING_MAX_BYTES:
  // the quality steps down from 80 until it fits, and the script stops rather
  // than go below 46.
  async function phonePainting(full, sign) {
    const small = await sharp(full).resize(720, 480).png().toBuffer();
    for (let quality = 80; quality >= 46; quality -= 2) {
      const file = await sharp(small).webp({ quality, effort: 6 }).toBuffer();
      if (file.length <= PHONE_PAINTING_MAX_BYTES) {
        console.log(`  ${sign}-720.webp: quality ${quality}, ${file.length} bytes`);
        return file;
      }
    }
    throw new Error(`${sign}-720.webp does not fit ${PHONE_PAINTING_MAX_BYTES} bytes at quality 46`);
  }

  const flatSheet = [], cardSheet = [];
  for (const sign of SIGNS) {
    const base = await plate(sign);

    // 5. the painting
    const f = { ...FLAT_FIG, ...(FLAT_FIG_BY_SIGN[sign] || {}) }, size = await figSize(cut[sign], f.area, f.k);
    const fig = await sharp(cut[sign]).resize(Math.round(size.w), Math.round(size.h), { kernel: 'lanczos3' }).png().toBuffer();
    const fx = f.cx - size.w / 2;
    const top = Math.max(f.cy - size.h / 2, tuckUnder(await outlineOf(fig, size.w), fx, S, f.clear, 600));
    const full = await compose(base, fig, fx, top, 1);
    await sharp(full).resize(1200, 800).webp({ quality: 84, effort: 6 }).toFile(path.join(ART_OUT, `${sign}-1200.webp`));
    writeFileSync(path.join(ART_OUT, `${sign}-720.webp`), await phonePainting(full, sign));
    if (CHECK) flatSheet.push(await sharp(full).resize(900, 600).toBuffer());

    // 6. the phone cards' closer cut
    const c = { ...CARD_FIG, ...(CARD_FIG_BY_SIGN[sign] || {}) }, csize = await figSize(cut[sign], c.area, c.k);
    const cfig = await sharp(cut[sign]).resize(Math.round(csize.w), Math.round(csize.h), { kernel: 'lanczos3' }).png().toBuffer();
    const cpts = await outlineOf(cfig, csize.w);
    const cx = c.cx - csize.w / 2, ctop = tuckUnder(cpts, cx, S, c.clear, c.minTop, arrowhead);
    const card = await sharp(await compose(base, cfig, cx, ctop, 0.86)).extract({ left: CARD.x0, top: CARD.y0, width: CARD.w, height: CARD.h }).toBuffer();
    const still = await sharp(card).resize(720, 480).webp({ quality: 80, effort: 6 }).toBuffer();
    writeFileSync(path.join(CARD_OUT, `${sign}-720.webp`), still);
    if (CHECK) cardSheet.push(await sharp(card).resize(900, 600).toBuffer());

    // 7. the same card in two layers, for the dial that turns under the
    //    figure: no disc may pass under the figure at any point of the turn
    for (const deg of turnSteps()) {
      const moved = S.map((s) => { const [x, y] = turned([s.cx, s.cy], deg); return { ...s, cx: x, cy: y, theta: s.theta + deg * Math.PI / 180 }; });
      if (!clears(cpts, cx, ctop, moved, c.clear)) throw new Error(`${sign}: a disc reaches the figure ${deg.toFixed(2)} degrees into the turn`);
    }
    const dial = await sharp(base).extract({ left: DIAL.x0, top: DIAL.y0, width: DIAL.w, height: DIAL.h })
      .resize(DIAL_PX.w, DIAL_PX.h, { kernel: 'lanczos3' }).webp({ quality: 78, effort: 6 }).toBuffer();
    const figure = await sharp(await figureOnly(cfig, cx, ctop, 0.86)).resize(720, 480)
      .webp({ quality: 80, alphaQuality: 80, effort: 6 }).toBuffer();
    writeFileSync(path.join(CARD_OUT, `${sign}-dial-900.webp`), dial);
    writeFileSync(path.join(CARD_OUT, `${sign}-figure-720.webp`), figure);
    // laid together at rest, the two files make the still card
    const pad = Math.ceil(Math.max(0, DIAL.y0 - CARD.y0) * DIAL_PX.w / DIAL.w) + 1;
    const restLeft = Math.round((CARD.x0 - DIAL.x0) * DIAL_PX.w / DIAL.w), restTop = Math.round((CARD.y0 - DIAL.y0) * DIAL_PX.w / DIAL.w) + pad;
    const rest = await sharp(await sharp(dial).extend({ top: pad, extendWith: 'copy' }).toBuffer()).extract({ left: restLeft, top: restTop, width: 720, height: 480 })
      .composite([{ input: figure }]).removeAlpha().raw().toBuffer();
    const ref = await sharp(still).removeAlpha().raw().toBuffer();
    let diff = 0, n = 0;
    for (let i = 720 * 3 * pad; i < ref.length; i++) { diff += Math.abs(rest[i] - ref[i]); n++; }
    const meanDiff = diff / n;
    if (meanDiff > 4) throw new Error(`${sign}: the two layers do not make the still card (mean difference ${meanDiff.toFixed(2)})`);
    console.log(sign, 'painting top', Math.round(top), 'card top', ctop, `layers ${Math.round(dial.length / 1024)} + ${Math.round(figure.length / 1024)} KB, still ${Math.round(still.length / 1024)} KB, layers vs still ${meanDiff.toFixed(2)}`);
  }

  if (CHECK) {
    for (const [name, sheet] of [['flat.jpg', flatSheet], ['card.jpg', cardSheet]]) {
      await sharp({ create: { width: 3600, height: 1800, channels: 3, background: '#000' } })
        .composite(sheet.map((input, i) => ({ input, left: (i % 4) * 900, top: Math.floor(i / 4) * 600 }))).jpeg({ quality: 84 }).toFile(path.join(CHECK, name));
    }
  }
})().catch((error) => { console.error(error); process.exit(1); });
