// node scripts/build-vespro.mjs /path/to/Selection.mp4
// The private C++ render is 1296x1080, 2499 frames at 30 fps. Keep the
// full twelve-sign sequence including the dissolve from Pisces to Aries.
// Versioned assets only. The v6 poster still serves Today and Learn.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import sharp from 'sharp';

const src = process.argv[2];
if (!src || createHash('sha256').update(readFileSync(src)).digest('hex') !==
    '87afb80b366b4076d98fc103fd46097e97295ae91884b0a0c171129d1780a6d7') {
  throw new Error('Expected the approved Vespro master of December 13, 2026');
}
const path = name => resolve(import.meta.dirname, '../public/assets/hero', name);
const run = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, ...args],
  { stdio: 'inherit' });
const work = mkdtempSync(resolve(tmpdir(), 'vespro-'));
try {
  const still = resolve(work, 'frame.png');
  run('-frames:v', '1', still);
  // Keep the full 6:5 composition at every width. CSS frames both layers
  // together so the medallion stays in place when the movie starts.
  for (const [suffix, width, budget] of [
    ['', 1296, 60], ['-mobile', 1296, 68], ['-mobile-narrow', 1296, 50],
    ['-ru', 1152, 48], ['-ru-mobile', 768, 33],
  ]) {
    const out = path('zodiacs-hero-poster' + suffix + '-v7.avif');
    for (let quality = 58; quality >= 20; quality -= 3) {
      const result = await sharp(still).resize(width).avif({ quality, effort: 6 }).toFile(out);
      if (result.size <= budget * 1024) break;
      if (quality <= 22) throw new Error('Poster exceeds budget: ' + out);
    }
  }
  if (!process.argv.includes('--posters-only')) {
    const encode = (name, ...options) => run('-vf', 'fps=20,scale=960:800:flags=lanczos', '-an',
      ...options, '-g', '240', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path(name));
    for (const pass of ['1', '2']) {
      encode('zodiacs-hero-v7.mp4', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '249k',
        '-threads', '4', '-pass', pass, '-passlogfile', resolve(work, 'fit-pass'));
    }
    encode('zodiacs-hero-v7-av1.mp4', '-c:v', 'libsvtav1', '-preset', '5', '-b:v', '155k',
      '-svtav1-params', 'lp=4:tune=0');
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
