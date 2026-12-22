/**
 * The face of the Moon that Today lights for any day of the month
 * (src/lib/today/moon-face.js), made from two of the site's own photographs:
 *
 *   node scripts/build-moon-face.mjs --masters <dir>
 *
 * <dir> holds their full-size originals, `moon-phases.webp` and
 * `full-moon.webp`, 2528 x 1696, from the storage branch
 * `claude/art-masters-20261128`. `moon-phases` holds the whole full Moon,
 * small; `full-moon` holds most of it, close. The close one lies over the
 * small one as far as it reaches, in the small one's tones, and lends the
 * ground beyond its reach its fine grain. Along the edge of the light a real
 * Moon shows ups and downs that a full Moon's photograph cannot hold, so small
 * round craters are drawn there, the same ones every time. They are a drawing,
 * not a map.
 *
 * Writes public/assets/moon/face-1280.webp, for the large Moon on a sharp wide
 * screen, and the same at half its size, face.webp, for every other one. Each
 * is three grey squares, one above the other. How bright the ground is, how far
 * it leans to the right, and how far it leans up (in the last two, mid-grey is
 * level).
 *
 * libvips output, so not in the drift job. Rerun it when this file changes.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const flag = process.argv.indexOf('--masters');
const masters = flag > 0 ? process.argv[flag + 1] : null;
if (!masters) throw new Error('build-moon-face: --masters <dir> with full-moon.webp and moon-phases.webp in it');
const N = 1280;
const R = N / 2;
// The full Moon's middle and radius in each photograph, in its own pixels.
const SMALL = { file: 'moon-phases', x: 2269.7, y: 276.45, r: 160.1 };
const CLOSE = { file: 'full-moon', x: 2080.86, y: 833.36, r: 986.97 };
// How the close photograph is turned and moved to bring its seas over the small one's.
const COS = Math.cos(28.87 * Math.PI / 180);
const SIN = Math.sin(28.87 * Math.PI / 180);
const DX = 0.0107;
const DY = 0.065;

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

async function photograph({ file }) {
  const { data, info } = await sharp(`${masters}/${file}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const grey = new Float32Array(width * height);
  for (let i = 0; i < grey.length; i += 1) grey[i] = (0.3 * data[i * 3] + 0.59 * data[i * 3 + 1] + 0.11 * data[i * 3 + 2]) / 255;
  return { grey, width, height };
}

/** The value between four pixels; `x` and `y` count from the first pixel's middle. */
function between(grey, width, height, x, y) {
  const X = clamp(x, 0, width - 1.001);
  const Y = clamp(y, 0, height - 1.001);
  const i = Math.floor(X);
  const j = Math.floor(Y);
  const f = X - i;
  const g = Y - j;
  const at = j * width + i;
  return (grey[at] * (1 - f) + grey[at + 1] * f) * (1 - g) + (grey[at + width] * (1 - f) + grey[at + width + 1] * f) * g;
}

/** Three passes of a moving average, along both sides of a square. */
function blur(grey, size, radius) {
  const other = new Float32Array(grey.length);
  const pass = (from, to, step, line) => {
    for (let j = 0; j < size; j += 1) {
      let sum = 0;
      for (let k = 0; k <= radius; k += 1) sum += from[j * line + k * step];
      for (let i = 0; i < size; i += 1) {
        to[j * line + i * step] = sum / (2 * radius + 1);
        sum += (i + radius + 1 < size ? from[j * line + (i + radius + 1) * step] : 0) - (i >= radius ? from[j * line + (i - radius) * step] : 0);
      }
    }
  };
  for (let k = 0; k < 3; k += 1) {
    pass(grey, other, 1, size);
    pass(other, grey, size, 1);
  }
}

/** Every pixel of an N by N square over the Moon: its index and where it stands, -1 to 1 each way. */
function* pixels() {
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) yield [y * N + x, (x + 0.5) / R - 1, (y + 0.5) / R - 1];
}

async function brightness() {
  // The small photograph, for tone alone: its compression shows when it is enlarged, so it is smoothed.
  const M = 184;
  const small = await photograph(SMALL);
  const seen = new Float32Array(M * M);
  const tone = new Float32Array(M * M);
  for (let y = 0; y < M; y += 1) for (let x = 0; x < M; x += 1) {
    const u = (x + 0.5) / M * 2 - 1;
    const v = (y + 0.5) / M * 2 - 1;
    if (Math.hypot(u, v) >= 0.97) continue;
    tone[y * M + x] = between(small.grey, small.width, small.height, SMALL.x + u * SMALL.r - 0.5, SMALL.y + v * SMALL.r - 0.5);
    seen[y * M + x] = 1;
  }
  const plain = tone.slice();
  blur(tone, M, 2);
  blur(seen, M, 2);
  for (let i = 0; i < tone.length; i += 1) tone[i] = seen[i] > 0.004 ? tone[i] / seen[i] : 0;
  const toneAt = (grey, u, v) => between(grey, M, M, (u + 1) / 2 * M - 0.5, (v + 1) / 2 * M - 0.5);

  // The close photograph, turned into place; each pixel is the mean of nine points.
  const close = await photograph(CLOSE);
  const near = new Float32Array(N * N);
  const reach = new Uint8Array(N * N);
  for (const [i, u, v] of pixels()) {
    const x = (u - DX) * CLOSE.r;
    const y = (v - DY) * CLOSE.r;
    const sx = CLOSE.x + x * COS - y * SIN;
    const sy = CLOSE.y + x * SIN + y * COS;
    if (sx < 2 || sy < 2 || sx > close.width - 2 || sy > close.height - 2) continue;
    const step = CLOSE.r / R / 3;
    for (let k = 0; k < 9; k += 1) near[i] += between(close.grey, close.width, close.height, sx - 0.5 + (k % 3 - 1) * step, sy - 0.5 + (Math.floor(k / 3) - 1) * step) / 9;
    reach[i] = 1;
  }

  // Its tones matched to the small one's, wherever both can be seen.
  let count = 0;
  const sums = [0, 0, 0, 0];
  for (const [i, u, v] of pixels()) {
    if (!reach[i] || u * u + v * v > 0.75) continue;
    const p = toneAt(plain, u, v);
    const q = near[i];
    count += 1;
    [p, q, p * p, q * q].forEach((value, k) => { sums[k] += value; });
  }
  const [ma, mb, aa, bb] = sums.map((sum) => sum / count);
  const gain = Math.sqrt(aa - ma * ma) / Math.sqrt(bb - mb * mb) * 1.25;

  const sharpFace = new Float32Array(N * N);
  const low = new Float32Array(N * N);
  const has = new Float32Array(N * N);
  for (const [i, u, v] of pixels()) {
    if (!reach[i] || (u - DX) ** 2 + (v - DY) ** 2 >= 0.96) continue;
    low[i] = sharpFace[i] = (near[i] - mb) * gain + ma;
    has[i] = 1;
  }
  const inside = has.slice();
  blur(low, N, 8);
  blur(has, N, 8);
  // Fine grain at a place of the close photograph, for ground that it does not reach.
  const grain = (px, py) => {
    const x = Math.round((px * COS + py * SIN + 1 + DX) * R);
    const y = Math.round((py * COS - px * SIN + 1 + DY) * R);
    const i = y * N + x;
    return x > 0 && y > 0 && x < N && y < N && inside[i] && has[i] > 0.97 ? 0.1 * Math.tanh((sharpFace[i] - low[i] / has[i]) / 0.1) : null;
  };

  const face = new Float32Array(N * N);
  for (const [i, u, v] of pixels()) {
    const far = ma + (toneAt(tone, u, v) - ma) * 1.22;
    // The small photograph is burnt out in the south-east; held back a little, it leaves room for the grain to be seen.
    const base = far > 0.74 ? 0.74 + 0.17 * Math.tanh((far - 0.74) / 0.17) : far;
    // The close photograph fades out before its cropped edges.
    const du = u - DX;
    const dv = v - DY;
    const px = du * COS - dv * SIN;
    const py = du * SIN + dv * COS;
    const edge = Math.min(0.452 - px, 0.872 - py, py + 0.842);
    const part = clamp(edge / 0.16) * clamp((0.975 - Math.hypot(du, dv)) / 0.05) * inside[i];
    const share = part * part * (3 - 2 * part);
    const rest = share < 1 ? (1 - share) * 0.95 * (grain(-px, py) ?? grain(px * 0.8 - 0.02, py * 0.8) ?? grain(-px * 0.7, py * 0.7) ?? 0) : 0;
    face[i] = base + (sharpFace[i] - base) * share + rest;
  }
  return face;
}

/** Craters as circles on a ball, so they flatten towards its edge. */
function craters(face) {
  let seed = 20261218;
  const random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const height = new Float32Array(N * N);
  for (let k = 0; k < 9000; k += 1) {
    const z = 0.06 + 0.94 * random();
    const angle = random() * 2 * Math.PI;
    const x = Math.sqrt(1 - z * z) * Math.cos(angle);
    const y = Math.sqrt(1 - z * z) * Math.sin(angle);
    // A few large ones, and many that show only on a sharp screen.
    const radius = k < 2600 ? 0.0065 + 0.05 * random() ** 9 : 0.0032 + 0.004 * random() ** 3;
    // The dark seas are smoother than the bright ground.
    if (face[Math.min(N - 1, Math.round((y + 1) * R)) * N + Math.min(N - 1, Math.round((x + 1) * R))] < 0.55 && random() < 0.8) continue;
    const reach = radius * 1.7;
    const depth = radius * (0.1 + 0.16 * random());
    const low = (middle) => Math.max(0, Math.floor((middle - reach + 1) * R));
    const high = (middle) => Math.min(N - 1, Math.ceil((middle + reach + 1) * R));
    for (let j = low(y); j <= high(y); j += 1) for (let i = low(x); i <= high(x); i += 1) {
      const u = (i + 0.5) / R - 1;
      const v = (j + 0.5) / R - 1;
      const w = 1 - u * u - v * v;
      if (w <= 0) continue;
      const away = Math.hypot(u - x, v - y, Math.sqrt(w) - z) / radius;
      if (away > 1.7) continue;
      height[j * N + i] += depth * (away < 1 ? Math.max(-0.7, 1.25 * away * away - 0.95) : 0.3 * ((1.7 - away) / 0.7) ** 2);
    }
  }
  return height;
}

const face = await brightness();
const height = craters(face);
const out = new Uint8Array(N * N * 3);
for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
  const i = y * N + x;
  const [left, right, up, down] = [x ? i - 1 : i, x < N - 1 ? i + 1 : i, y ? i - N : i, y < N - 1 ? i + N : i];
  out[i] = Math.round(clamp(face[i]) * 255);
  // The drawn craters, with a trace of slope read from the photograph's own brightness.
  out[N * N + i] = Math.round(clamp(0.5 - ((height[right] - height[left]) * R / 2 + (face[right] - face[left]) * 1.8) / 2) * 255);
  out[2 * N * N + i] = Math.round(clamp(0.5 + ((height[down] - height[up]) * R / 2 + (face[down] - face[up]) * 1.8) / 2) * 255);
}
await mkdir(`${root}public/assets/moon`, { recursive: true });
const fine = sharp(out, { raw: { width: N, height: N * 3, channels: 1 } });
for (const [name, picture] of [['face-1280', fine.clone()], ['face', fine.clone().resize(N / 2, N * 1.5, { kernel: 'lanczos3' })]]) {
  const { width, height, size } = await picture.webp({ quality: Number(process.env.Q ?? 45), effort: 6 }).toFile(`${root}public/assets/moon/${name}.webp`);
  console.log(`${name}.webp  ${width}x${height}  ${(size / 1024).toFixed(1)} KB`);
}
