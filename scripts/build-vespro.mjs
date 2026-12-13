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
  if (!process.argv.includes('--films-only')) {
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
  }
  if (!process.argv.includes('--posters-only')) {
    // Place refreshes in the last tenth of each painted dissolve. Give the
    // encoder a full Aries keyframe before playback wraps to the poster.
    let frame = 0;
    const refresh = [48,65,64,57,72,73,66,67,53,61,53,82].map(tenths => {
      frame += 2 * (tenths + 6);
      return (frame - 2) / 20;
    });
    // AV1 refreshes every fourth sign. Quality-based encoding keeps the
    // moving frames clear even when the next sign has a detailed backdrop.
    const av1Refresh = refresh.filter((_, i) => (i + 1) % 4 === 0);
    const colors = '=1:transfer_characteristics=1:matrix_coefficients=1';
    const encode = (name, ...options) => run('-vf', 'fps=20,scale=960:800:flags=lanczos', '-an',
      ...options, '-g', '1800', '-force_key_frames',
      (name.endsWith('-av1.mp4') ? av1Refresh : refresh).join(','),
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      '-pix_fmt', 'yuv420p', '-bsf:v',
      (name.endsWith('-av1.mp4') ? 'av1_metadata=color_primaries' : 'h264_metadata=colour_primaries') + colors,
      '-movflags', '+faststart', path(name));
    for (const pass of ['1', '2']) {
      encode('zodiacs-hero-v7.mp4', '-c:v', 'libx264', '-preset', 'slow', '-b:v', '246k',
        '-threads', '4', '-x264-params', 'scenecut=0:zones=1654,1665,b=3.0', '-pass', pass, '-passlogfile', resolve(work, 'fit-pass'));
    }
    encode('zodiacs-hero-v7-av1.mp4', '-c:v', 'libsvtav1', '-preset', '5', '-crf', '51',
      '-svtav1-params', 'lp=4:tune=1');

    // Compare matching frames in every dissolve, including the final loop.
    // A file can meet the byte budget yet save almost every bit for keyframes.
    const stats = execFileSync('ffmpeg', ['-v', 'error', '-i', path('zodiacs-hero-v7-av1.mp4'),
      '-i', path('zodiacs-hero-v7.mp4'), '-filter_complex', '[0:v][1:v]ssim=stats_file=-',
      '-an', '-f', 'null', '-'], { encoding: 'utf8' });
    const similarity = Array.from(stats.matchAll(/All:([\d.]+)/g), m => Number(m[1]));
    if (similarity.length !== frame) throw new Error('Missing video frames');
    for (const time of refresh) {
      const end = Math.round(time * 20) + 2;
      const fade = similarity.slice(end - 12, end);
      const mean = fade.reduce((a, b) => a + b, 0) / fade.length;
      if (mean < 0.9 || Math.min(...fade) < 0.84) {
        throw new Error('Inspect the dissolve at ' + time + 's');
      }
    }
    if (similarity.at(-1) < 0.94) throw new Error('Inspect the return to Aries');
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
