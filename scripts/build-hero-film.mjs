/**
 * The homepage hero film, v6, and the posters cut from its first frame: the
 * film approved on 2026-12-09 (v5) with the Cancer circle's glyph laid level,
 * patched frame by frame, with no new generation.
 *
 *   node scripts/build-hero-film.mjs --source <clip.mp4> [--work <dir>] [--posters-only]
 *
 * <clip.mp4> is the generated clip with its Cancer glyph laid again, which is
 * not in the repository: Kling 3.0 (4K mode, 5 s, no sound) from the approved
 * picture as its start frame, Higgsfield job
 * e50a3bc1-8ced-4f28-9d43-e2ab47698965, 3840 x 2160, 121 frames at 24 fps,
 * through scripts/build-hero-clip-cancer.py. The picture and the start frame
 * come from scripts/build-hero-picture.mjs; docs/platform/zodiacs-ai/CARD-ART.md
 * ("Homepage hero film") has the prompt and settings. The v5 film was cut the
 * same way from the clip as generated.
 *
 * The film plays the clip forward and then backward (frames 0 to 120, then
 * 119 to 1), 240 frames, 10 s, so the page's looping <video> returns to its
 * first frame without a cut, as the earlier film did. The clip's colours are
 * BT.601; the film is converted to BT.709 and tagged so, and the posters are
 * read from the clip's first frame with the same matrix, so the film fades in
 * over its poster without a visible change.
 *
 * Writes into public/assets/hero/, under new names (every earlier hero file
 * stays published, byte for byte, v5 included):
 *   zodiacs-hero-v6.mp4                         H.264, 1920 x 1080
 *   zodiacs-hero-v6-av1.mp4                     AV1, 1920 x 1080
 *   zodiacs-hero-poster-v6.avif / .jpg          1600 x 900, the whole frame
 *   zodiacs-hero-poster-mobile-v6.avif          1440 x 1080, the middle 4:3
 *   zodiacs-hero-poster-mobile-narrow-v6.avif   970 x 1080, the middle of it
 *   zodiacs-hero-poster-ru-v6.avif              1440 x 810, the whole frame
 *   zodiacs-hero-poster-ru-mobile-v6.avif       420 x 810, the middle of it
 *   zodiacs-hero-poster-small-v6.avif           720 x 405, the whole frame,
 *     for /today/'s opening band on a phone, darkened behind its text
 * The phone cuts are centred and full height, as the page shows the film
 * (object-fit: cover), so poster and film show the same pixels on a phone.
 * The Russian phone cut keeps the earlier one's 420 x 810 shape and budget,
 * so on Russian screens 480 to 719px wide it is a closer view than the film.
 *
 * --posters-only writes the posters alone and leaves the films as they are.
 * The posters come from the clip's first frame alone, so on the same machine
 * a second run writes them byte for byte again.
 *
 * ffmpeg, libaom and libvips output is not byte-stable across platforms, so
 * these files are not in the drift job; scripts/build-hero-film.test.mjs
 * checks the set, its sizes and its budgets.
 */
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'public/assets/hero');

function arg(flag) {
  const at = process.argv.indexOf(flag);
  return at === -1 ? null : process.argv[at + 1];
}

const source = arg('--source');
const keepWork = arg('--work');
const postersOnly = process.argv.includes('--posters-only');
if (!source) {
  console.error('Usage: node scripts/build-hero-film.mjs --source <clip.mp4> [--work <dir>] [--posters-only]');
  process.exit(1);
}

export const FILM = {
  width: 1920,
  height: 1080,
  fps: 24,
  /** H.264 High, level 4.0, two passes: the bitrate lands near the earlier film's 2.3 MB. */
  h264: ['-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'film', '-profile:v', 'high', '-level:v', '4.0',
    '-g', '240', '-keyint_min', '240', '-sc_threshold', '0', '-bf', '3', '-b:v', '1900k'],
  /** AV1 main profile, 8 bit, two passes: the bitrate lands near the earlier film's 1.5 MB. */
  av1: ['-c:v', 'libaom-av1', '-cpu-used', '4', '-row-mt', '1', '-tiles', '2x2',
    '-g', '240', '-keyint_min', '240', '-lag-in-frames', '35', '-aq-mode', '1', '-b:v', '1450k'],
};
const TAGS = ['-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const MP4 = ['-an', '-map_metadata', '-1', '-movflags', '+faststart', '-fflags', '+bitexact'];
const AVIF = { effort: 9, chromaSubsampling: '4:2:0' };
/** AVIF quality per poster, each chosen to stay near the byte size of the poster it replaces. */
export const POSTERS = {
  desktop: { name: 'zodiacs-hero-poster-v6', width: 1600, height: 900, quality: 38 },
  mobile: { name: 'zodiacs-hero-poster-mobile-v6', width: 1440, height: 1080, quality: 40 },
  narrow: { name: 'zodiacs-hero-poster-mobile-narrow-v6', width: 970, height: 1080, quality: 41 },
  // The Russian pair stays inside the budgets scripts/check-i18n-r2-ru.mjs sets (48 KB and 33 KB).
  ru: { name: 'zodiacs-hero-poster-ru-v6', width: 1440, height: 810, quality: 38 },
  ruMobile: { name: 'zodiacs-hero-poster-ru-mobile-v6', width: 420, height: 810, quality: 58 },
  // /today/'s phone band, near the 18 KB of the earlier poster it replaces there.
  small: { name: 'zodiacs-hero-poster-small-v6', width: 720, height: 405, quality: 40 },
};
/** The JPEG fallback, near the earlier one's 190 KB. */
const JPEG = { quality: 78, mozjpeg: true };

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
const work = keepWork ?? mkdtempSync(join(tmpdir(), 'hero-film-'));
mkdirSync(work, { recursive: true });

const frames = Number(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
  'stream=nb_read_frames', '-of', 'csv=p=0', source]).trim());
if (!(frames > 2)) throw new Error(`build-hero-film: could not count the frames of ${source}`);

const h264 = join(outDir, 'zodiacs-hero-v6.mp4');
const av1 = join(outDir, 'zodiacs-hero-v6-av1.mp4');
const written = [];
if (!postersOnly) {
  // The clip forward, then backward without repeating either end, as lossless 1080p.
  const scale = `scale=${FILM.width}:${FILM.height}:in_color_matrix=bt601:out_color_matrix=bt709:in_range=tv:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int`;
  const palindrome = join(work, 'palindrome.mkv');
  run('ffmpeg', ['-v', 'error', '-y', '-i', source, '-filter_complex',
    `[0:v]${scale},format=yuv420p,split[f][r];[r]reverse,trim=start_frame=1:end_frame=${frames - 1},setpts=PTS-STARTPTS[b];` +
    `[f][b]concat=n=2:v=1:a=0,setpts=N/(${FILM.fps}*TB)[v]`,
    '-map', '[v]', '-r', String(FILM.fps), '-c:v', 'ffv1', palindrome]);

  /** Two passes at the codec's bitrate; the first pass writes only its log. */
  const encode = (codec, prefix, out) => {
    const log = join(work, prefix);
    run('ffmpeg', ['-v', 'error', '-y', '-i', palindrome, ...codec, ...TAGS, '-pass', '1', '-passlogfile', log, '-an', '-f', 'null', '-']);
    run('ffmpeg', ['-v', 'error', '-y', '-i', palindrome, ...codec, ...TAGS, '-pass', '2', '-passlogfile', log, ...MP4, out]);
  };
  encode(FILM.h264, 'x264', h264);
  encode(FILM.av1, 'aom', av1);
  written.push(h264, av1);
}

// The posters: the clip's own first frame, read with the clip's matrix.
const first = join(work, 'first.png');
run('ffmpeg', ['-v', 'error', '-y', '-i', source, '-frames:v', '1', '-vf',
  'scale=in_color_matrix=bt601:in_range=tv:out_range=pc:flags=lanczos+accurate_rnd+full_chroma_int,format=rgb24', first]);
const whole = (width, height) => sharp(first).resize(width, height, { kernel: 'lanczos3' });
/** The middle `width` pixels of the whole frame at `height` pixels tall. */
const middle = async (width, height) => {
  const full = await whole(Math.round((height * 16) / 9), height).png().toBuffer();
  const fullWidth = Math.round((height * 16) / 9);
  return sharp(full).extract({ left: Math.round((fullWidth - width) / 2), top: 0, width, height });
};
const avif = async (image, poster) => {
  const file = join(outDir, `${poster.name}.avif`);
  await image.avif({ ...AVIF, quality: poster.quality }).toFile(file);
  return file;
};
written.push(await avif(whole(POSTERS.desktop.width, POSTERS.desktop.height), POSTERS.desktop));
const jpg = join(outDir, `${POSTERS.desktop.name}.jpg`);
await whole(POSTERS.desktop.width, POSTERS.desktop.height).jpeg(JPEG).toFile(jpg);
written.push(jpg);
written.push(await avif(await middle(POSTERS.mobile.width, POSTERS.mobile.height), POSTERS.mobile));
written.push(await avif(await middle(POSTERS.narrow.width, POSTERS.narrow.height), POSTERS.narrow));
written.push(await avif(whole(POSTERS.ru.width, POSTERS.ru.height), POSTERS.ru));
written.push(await avif(await middle(POSTERS.ruMobile.width, POSTERS.ruMobile.height), POSTERS.ruMobile));
written.push(await avif(whole(POSTERS.small.width, POSTERS.small.height), POSTERS.small));

for (const file of written) console.log(`build-hero-film: ${file.slice(root.length)} ${statSync(file).size} bytes`);
if (!keepWork) rmSync(work, { recursive: true, force: true });
