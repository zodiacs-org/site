/**
 * The full-size original of the Mercury retrograde pages' picture
 * (`mercury-retrograde` in src/lib/hero-art.mjs), derived from the owner's
 * picture: Mercury's sunlit, cratered horizon under the looping path of its
 * retrograde, 1024 x 576.
 *
 *   node scripts/build-mercury-retrograde-master.mjs --source <owner jpg> --out <masters dir>
 *
 * The picture is 16:9 and its loop sits 65px under the top edge, so it needs
 * sky above it before it can be framed at 3:2. The script continues the
 * picture's own sky upward and generates nothing: 111 rows tiled from its
 * first 48 rows, which carry no loop, mirrored so every join is continuous;
 * each row takes its pixels a little further right than the row below, so
 * the Milky Way keeps its slant (mirrored back inside the picture at the
 * right edge, as withSkyAbove in scripts/build-card-art.mjs does); and the
 * rows darken toward the top, the top row at 45%, so the picture's edge meets
 * the page's void instead of a lit Milky Way. Nothing else moves. The
 * 1024 x 687 result is enlarged to the 2528 x 1696 of every hero original.
 *
 * Writes:
 *   <out>/mercury-retrograde.webp, the 2528 x 1696 original, lossless, for
 *     `node scripts/build-hero-art.mjs --masters <out> --only mercury-retrograde`;
 *     it is never served and never committed;
 *   public/assets/art/mercury-retrograde-1200.webp, 1200 x 805, the share
 *     card's picture (`mercuryRetrograde` in src/lib/og-art-cards.mjs).
 *
 * The rows and the slant are measured on the owner's file, so the script
 * takes that file alone, byte for byte (SOURCE_SHA256). libvips output is not
 * byte-stable across platforms, so neither file is in the drift job.
 */
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const SOURCE_SHA256 = '59fd3bf796dee02a9160252eaf54052fd9f44e79036c54bcccfe13a71b4a9c35';
const SOURCE_WIDTH = 1024;
const SOURCE_HEIGHT = 576;
/** The rows of sky added above the picture, and the loop-free rows at its top that they are tiled from. */
const EXT = 111;
const STRIP = 48;
/** How much further right, per row up, an added row takes its pixels: the Milky Way's slant. */
const SLANT = 1.2;
/** An added row keeps 1 - DARKEN * (e / EXT) ** DARKEN_POWER of its light, e rows above the picture. */
const DARKEN = 0.55;
const DARKEN_POWER = 1.4;
const MASTER = { width: 2528, height: 1696 };
const CARD = { width: 1200, height: 805, output: 'public/assets/art/mercury-retrograde-1200.webp' };
const CARD_BUDGET = 160 * 1024;

function arg(flag) {
  const at = process.argv.indexOf(flag);
  return at === -1 ? null : process.argv[at + 1];
}

const sourcePath = arg('--source');
const outDir = arg('--out');
if (!sourcePath || !outDir) {
  console.error('Usage: node scripts/build-mercury-retrograde-master.mjs --source <owner jpg> --out <masters dir>');
  process.exit(1);
}

const source = await readFile(sourcePath);
const digest = createHash('sha256').update(source).digest('hex');
if (digest !== SOURCE_SHA256) throw new Error(`${sourcePath} is not the owner's picture: SHA-256 ${digest}, expected ${SOURCE_SHA256}`);
const { data, info: { width, height, channels } } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
if (width !== SOURCE_WIDTH || height !== SOURCE_HEIGHT || channels !== 3) {
  throw new Error(`${sourcePath} decodes to ${width} x ${height} x ${channels}, expected ${SOURCE_WIDTH} x ${SOURCE_HEIGHT} x 3`);
}

// The original's rows go below EXT new rows; e counts the new rows upward, 1 just above the original's first row.
const composite = Buffer.alloc(width * (height + EXT) * channels);
data.copy(composite, width * EXT * channels);
for (let e = 1; e <= EXT; e++) {
  const t = (e - 1) % (2 * STRIP);
  const row = t < STRIP ? t : 2 * STRIP - 1 - t;
  const shift = Math.round(SLANT * e);
  const light = 1 - DARKEN * (e / EXT) ** DARKEN_POWER;
  const y = EXT - e;
  for (let x = 0; x < width; x++) {
    const from = x + shift < width ? x + shift : 2 * width - 1 - (x + shift);
    for (let c = 0; c < channels; c++) {
      composite[(y * width + x) * channels + c] = Math.round(data[(row * width + from) * channels + c] * light);
    }
  }
}
const sized = (size) => sharp(composite, { raw: { width, height: height + EXT, channels } })
  .resize(size.width, size.height, { fit: 'fill', kernel: 'lanczos3' });

await mkdir(outDir, { recursive: true });
const masterPath = join(outDir, 'mercury-retrograde.webp');
const master = await sized(MASTER).webp({ lossless: true }).toFile(masterPath);
console.log(`${masterPath}  ${master.width} x ${master.height}  ${(master.size / 1024).toFixed(0)} KB`);

let card;
let quality;
for (quality of [86, 82]) {
  card = await sized(CARD).webp({ quality, effort: 6 }).toBuffer();
  if (card.length <= CARD_BUDGET) break;
}
if (card.length > CARD_BUDGET) throw new Error(`${CARD.output}: ${card.length} bytes at quality ${quality}, over the ${CARD_BUDGET}-byte budget`);
await writeFile(join(root, CARD.output), card);
console.log(`${CARD.output}  ${CARD.width} x ${CARD.height}  quality ${quality}  ${(card.length / 1024).toFixed(1)} KB`);
