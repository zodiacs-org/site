/**
 * The homepage hero's picture, as approved on 2026-12-09: the generated
 * astronomical clock (Higgsfield job 7a70eecb-a9ee-44df-ab2e-c9cd409bf5ca,
 * "hero13", 10880 x 6120) with a small bronze ornament laid into each gap
 * between the sign circles, cut from a generated ornament sheet (Higgsfield
 * job 66f87eb5-1cd6-4eb2-8f85-1babd58ee653, 5440 x 3060). Every other pixel
 * of the picture is untouched.
 *
 *   node scripts/build-hero-picture.mjs --picture <hero13.png> --ornament <ornament.png> --out <hero.png> [--start-frame <start.jpg>]
 *
 * --start-frame also writes the 3840 x 2160 JPEG (quality 95, no chroma
 * subsampling) that was uploaded as the hero film's start frame. Neither
 * original nor any result is committed; the film and its posters are cut by
 * scripts/build-hero-film.mjs, and docs/platform/zodiacs-ai/CARD-ART.md
 * ("Homepage hero film") has the generation settings.
 */
import sharp from 'sharp';

sharp.cache(false);

function arg(flag, fallback = null) {
  const at = process.argv.indexOf(flag);
  return at === -1 ? fallback : process.argv[at + 1];
}

const picture = arg('--picture');
const ornament = arg('--ornament');
const out = arg('--out');
const startFrame = arg('--start-frame');
if (!picture || !ornament || !out) {
  console.error('Usage: node scripts/build-hero-picture.mjs --picture <hero13.png> --ornament <ornament.png> --out <hero.png>');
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

const result = await sharp(picture).composite(layers).png({ compressionLevel: 3 }).toBuffer();
await sharp(result).toFile(out);
console.log(`build-hero-picture: ${layers.length} ornaments laid into ${out}`);
if (startFrame) {
  await sharp(result)
    .flatten({ background: '#000' })
    .resize(3840, 2160, { kernel: 'lanczos3' })
    .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
    .toFile(startFrame);
  console.log(`build-hero-picture: start frame ${startFrame}`);
}
