/**
 * Page-sized cuts of the photographs that sit behind a page's headline
 * (src/components/art/HeroArt.astro; the list is src/lib/hero-art.mjs).
 *
 *   node scripts/build-hero-art.mjs --masters <dir> [--only <name>]
 *
 * <dir> holds the full-size originals, {name}.webp at 2528 x 1696. They are
 * kept on the storage branch claude/art-masters-20261128 (folder
 * art-masters/2026-11-28/), never on main, so this script is run by hand and
 * its output is committed. It always cuts from the original and never
 * enlarges the 1200px share-card copy.
 *
 * Writes, for each picture, into public/assets/art/hero/:
 *   {name}-wide-{960,1440}.{avif,webp}   the whole 3:2 frame;
 *   {name}-band-{780,1170}.{avif,webp}   a 2:1 cut around the subject.
 *
 * libvips and libaom output is not byte-stable across platforms, so these
 * files are not in the drift job; src/lib/hero-art.test.ts checks the set
 * and its sizes.
 */
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERO_ART, HERO_ART_BAND_RATIO, HERO_ART_BAND_WIDTHS, HERO_ART_WIDE_WIDTHS, heroArtHeight } from '../src/lib/hero-art.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'public/assets/art/hero');
const AVIF = { quality: 50, effort: 7, chromaSubsampling: '4:2:0' };
const WEBP = { quality: 78, effort: 6 };

function arg(flag) {
  const at = process.argv.indexOf(flag);
  return at === -1 ? null : process.argv[at + 1];
}

const mastersDir = arg('--masters');
const only = arg('--only');
if (!mastersDir) {
  console.error('Usage: node scripts/build-hero-art.mjs --masters <dir> [--only <name>]');
  process.exit(1);
}

await mkdir(outDir, { recursive: true });
let total = 0;
for (const [name, art] of Object.entries(HERO_ART)) {
  if (only && only !== name) continue;
  const source = resolve(mastersDir, `${name}.webp`);
  const meta = await sharp(source).metadata();
  if (meta.width < Math.max(...HERO_ART_WIDE_WIDTHS)) {
    throw new Error(`${source} is ${meta.width}px wide: cut from the full-size original, not a smaller copy`);
  }

  const cropWidth = Math.round(meta.width * art.band.width);
  const cropHeight = Math.round(cropWidth / HERO_ART_BAND_RATIO);
  const left = Math.min(Math.max(0, Math.round(meta.width * art.band.left)), meta.width - cropWidth);
  const top = Math.min(Math.max(0, Math.round(meta.height * art.band.centerY - cropHeight / 2)), meta.height - cropHeight);
  if (cropWidth < Math.max(...HERO_ART_BAND_WIDTHS)) {
    throw new Error(`${name}: the band cut is ${cropWidth}px wide, narrower than its largest file`);
  }

  const jobs = [
    ...HERO_ART_WIDE_WIDTHS.map((width) => ['wide', width, () => sharp(source).resize(width, heroArtHeight('wide', width), { fit: 'cover' })]),
    ...HERO_ART_BAND_WIDTHS.map((width) => [
      'band',
      width,
      () => sharp(source).extract({ left, top, width: cropWidth, height: cropHeight }).resize(width, heroArtHeight('band', width), { fit: 'cover' }),
    ]),
  ];
  for (const [cut, width, pipeline] of jobs) {
    const base = join(outDir, `${name}-${cut}-${width}`);
    const avif = await pipeline().avif(AVIF).toFile(`${base}.avif`);
    const webp = await pipeline().webp(WEBP).toFile(`${base}.webp`);
    total += avif.size + webp.size;
    console.log(`${name}-${cut}-${width}  avif ${(avif.size / 1024).toFixed(1)} KB  webp ${(webp.size / 1024).toFixed(1)} KB`);
  }
}
console.log(`Total ${(total / 1024).toFixed(0)} KB`);
