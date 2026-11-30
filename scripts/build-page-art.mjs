/**
 * The photographs that took the place of the 2026-11-07 brass paintings on
 * the pages (owner-approved 2026-11-29), each cut for the frame it fills:
 *
 *   node scripts/build-page-art.mjs --masters <dir>
 *
 * <dir> holds the full-size originals, {source}.webp at 2528 x 1696, from the
 * storage branch claude/art-masters-20261128 (never on main). Writes
 * public/assets/art/{name}-720.webp and {name}-1200.webp, the two widths
 * src/lib/art.ts serves, at the size its ART entry states. `crop` is the
 * left edge, the top edge and the width of the cut, as fractions of the
 * original; its height follows from the piece's shape.
 *
 * libvips output, so not in the drift job. Rerun it when a cut changes.
 */
import sharp from 'sharp';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'public/assets/art');

export const PAGE_ART = {
  // /today/: the Sun breaking over the edge of the Earth, in the band under the hero.
  'today-sunrise': { source: 'sun-over-earth', width: 1200, height: 675, crop: { left: 0, top: 0.08, width: 1 } },
  // /rising-sign/: one bright star rising over a dark sea, behind the "next step" card.
  'rising-star': { source: 'star-over-sea', width: 1200, height: 675, crop: { left: 0, top: 0.08, width: 1 } },
  // /birth-chart/ "No birth time?" and the moon sign card on /rising-sign/: the half-lit Moon.
  'half-moon': { source: 'moon-crescent', width: 1200, height: 750, crop: { left: 0, top: 0.034, width: 1 } },
  // /tools/: the silver armillary sphere on the "Not sure which tool?" card.
  'tools-armillary': { source: 'armillary-sphere', width: 1200, height: 750, crop: { left: 0.25, top: 0.1, width: 0.75 } },
  // The birthday pages' chart form: twelve pastel candles.
  'birthday-form-candles': { source: 'birthday-candles', width: 1200, height: 525, crop: { left: 0, top: 0.17, width: 1 } },
};

const at = process.argv.indexOf('--masters');
if (at === -1 || !process.argv[at + 1]) {
  console.error('Usage: node scripts/build-page-art.mjs --masters <dir>');
  process.exit(1);
}
const mastersDir = process.argv[at + 1];

for (const [name, piece] of Object.entries(PAGE_ART)) {
  const source = resolve(mastersDir, `${piece.source}.webp`);
  const meta = await sharp(source).metadata();
  const cropWidth = Math.round(meta.width * piece.crop.width);
  const cropHeight = Math.round((cropWidth * piece.height) / piece.width);
  const left = Math.round(meta.width * piece.crop.left);
  const top = Math.min(Math.round(meta.height * piece.crop.top), meta.height - cropHeight);
  if (cropWidth < piece.width) throw new Error(`${name}: the cut is ${cropWidth}px wide, narrower than the file it makes`);
  for (const width of [720, 1200]) {
    const height = Math.round((width * piece.height) / piece.width);
    const out = await sharp(source)
      .extract({ left, top, width: cropWidth, height: cropHeight })
      .resize(width, height, { fit: 'cover' })
      .webp({ quality: 80, effort: 6 })
      .toFile(join(outDir, `${name}-${width}.webp`));
    console.log(`${name}-${width}.webp  ${width}x${height}  ${(out.size / 1024).toFixed(1)} KB`);
  }
}
