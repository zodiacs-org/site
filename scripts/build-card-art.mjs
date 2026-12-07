/**
 * Small variants of the cards' artwork, for the assistant panels and the
 * share images. Every piece has two twins: the dark one, for the dark host
 * theme, and a daylight twin with the same subject, framing and camera,
 * for the light theme. Sources, all 720px masters at 3:2:
 *
 *   the twelve sign panels, public/assets/sign-art/<sign>-720.webp (dark);
 *   the cards' own pieces, public/assets/card-art/<name>-720.webp (dark);
 *   every daylight twin, public/assets/card-art/<key>-light-720.webp.
 *
 * Writes:
 *
 *   public/assets/card-art/panel/<key>-400.avif and -480.avif, and
 *     <key>-light-400.avif and -light-480.avif, retained from the earlier
 *     inline panel design. Current chat panels use the larger published
 *     masters, so these variants remain for older build references;
 *   public/assets/card-art/share/<sign>-1200.jpg and <piece>-720.jpg or
 *     <piece>-1200.jpg, read
 *     by the share image renderer (src/server/result-preview.ts), which
 *     cannot decode WebP. The share images run the art across the whole
 *     1200x630 picture, so they take the largest source there is: the sign
 *     panels' 1200px originals in public/assets/sign-art/ and the pieces'
 *     largest masters. They are dark cards, so they take the dark twins only,
 *     with the cards' dimming of the dark art (saturate .92, brightness .86)
 *     baked in, so the renderer draws them as they are;
 *   public/assets/card-art/share/chinese-<animal>-1600.jpg, the twelve
 *     Chinese zodiac animals of public/assets/art/chinese-zodiac/ for the
 *     Chinese zodiac share card, from their 1920px pieces at 1600x900 (they
 *     keep their 16:9; the renderer draws each around where its animal
 *     stands), with the same dimming. `--chinese-zodiac` writes only these.
 *
 * Run by hand after changing a source: node scripts/build-card-art.mjs.
 * A new piece starts as a 1536x1024 PNG named <key>-source.png (dark) or
 * <key>-light-source.png (daylight twin); `node scripts/build-card-art.mjs
 * --masters <dir>` writes the 720px masters from every such PNG in <dir>.
 * The three October 18 portrait pieces also have original 1536x2736 PNGs;
 * `--hires-masters <dir>` crops them to the existing composition and writes
 * 1200x800 WebP masters. See CARD-ART.md for their source job IDs.
 * Since 0.7.0 the cards' own pieces are photographs and chart wheels, dark
 * only, with no daylight twin: public/assets/card-art/photo/<key>-1200.webp.
 * `--photo-masters <dir>` writes the photographs from <dir>: a generated
 * original named <key>-source.png (3:2), or, for a piece kept from the site,
 * the site's full-size original <name>.webp (storage branch
 * claude/art-masters-20261128), cut 3:2 around its subject (PHOTO_CUTS). The
 * owner's own picture is <key>-source.jpg, with sky added above its subject
 * (PHOTO_SKY). The two wheel pieces come from scripts/build-wheel-art.ts.
 * `--photo-share` writes only their share JPEGs (share/photo-<key>-1200.jpg).
 * With either, `--only <key>,<key>` writes just those pieces. The brass pieces
 * they replaced stay published for panels already cached.
 * Like the figure assets and cabinet materials, the encodes are libvips
 * output and not byte-stable across platforms, so they are not in the drift
 * job; the panels' own drift check covers what they embed.
 */
import sharp from 'sharp';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
export const CARD_ART_SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
export const CARD_ART_PIECES = ['wedding-hero', 'sky-calendar-hero', 'milestones-hero', 'twins-hero'];
export const CARD_ART_HIRES_PIECES = ['sky-calendar-hero', 'milestones-hero', 'twins-hero'];
/** The cards' photographs (0.7.0; 0.7.3 adds Mercury's retrograde and the Moon for the sky fact check), dark only, in public/assets/card-art/photo/. */
export const CARD_ART_PHOTOS = ['astrocartography', 'retrograde', 'good-days', 'vedic-signs', 'numerology', 'milestones', 'sky-calendar', 'wedding', 'mercury-retrograde', 'moon-phase'];
/** The cards' chart wheel pieces, drawn by scripts/build-wheel-art.ts into the same folder. */
export const CARD_ART_WHEELS = ['chart-twins', 'chart'];
/** The most one card picture may weigh, in bytes (1200 x 800 WebP). */
export const PHOTO_BUDGET = 120_000;
/** A piece kept from the site: the full-size original it is cut from, and the left edge of the cut as a share of its width. The cut runs to the right edge, 3:2, around the vertical centre. */
const PHOTO_CUTS = { numerology: ['numerology-dial', 0.3], milestones: ['saturn-rings', 0.34], 'sky-calendar': ['moon-month-grid', 0.37], 'moon-phase': ['full-moon', 0.3] };
/**
 * The owner's picture of Mercury (1024 x 576) has its retrograde loop too near the top for the card's top fade, so
 * `rows` rows of its own sky go above it: its first rows again, moved `shift` pixels along the Milky Way's slant
 * (mirrored back past the right edge), blending over the last `feather` rows into a mirror of the first rows, so
 * the join does not show. The cut is then 3:2 around the centre, the loop clear of the fade.
 */
const PHOTO_SKY = { 'mercury-retrograde': { rows: 62, shift: 83, feather: 20 } };
export const CHINESE_ZODIAC_ART = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];
const HIRES_CROP_Y = { 'sky-calendar-hero': 764, 'milestones-hero': 891, 'twins-hero': 772 };
/** One AVIF quality for the retained small panel variants, both twins. */
const PANEL_QUALITY = 36;

const sources = [
  ...CARD_ART_SIGNS.map((key) => [key, `public/assets/sign-art/${key}-720.webp`]),
  ...CARD_ART_PIECES.map((key) => [key, `public/assets/card-art/${key}-720.webp`]),
];
const lightSources = [...CARD_ART_SIGNS, ...CARD_ART_PIECES].map((key) => [`${key}-light`, `public/assets/card-art/${key}-light-720.webp`]);
/** The share images' sources and widths: each picture's largest master. */
export const SHARE_ART = [
  ...CARD_ART_SIGNS.map((key) => [key, `public/assets/sign-art/${key}-1200.webp`, 1200]),
  ...CARD_ART_PIECES.map((key) => {
    const width = CARD_ART_HIRES_PIECES.includes(key) ? 1200 : 720;
    return [key, `public/assets/card-art/${key}-${width}.webp`, width];
  }),
  ...[...CARD_ART_PHOTOS, ...CARD_ART_WHEELS].map((key) => [`photo-${key}`, `public/assets/card-art/photo/${key}-1200.webp`, 1200]),
];

/** CSS saturate(s) as a colour matrix (Filter Effects, feColorMatrix type="saturate"). */
function saturate(s) {
  return [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ];
}

/** The share renderer's copy of one piece: resized, with the cards' dimming of the dark art, as a JPEG. */
function shareJpeg(path, resize) {
  return sharp(new URL(path, root).pathname).resize(resize).recomb(saturate(0.92)).linear(0.86, 0)
    .jpeg({ quality: 74, mozjpeg: true }).toBuffer();
}

/** The Chinese zodiac animals for the share card, at 1600x900. */
export async function buildChineseZodiacShareArt() {
  await mkdir(new URL('public/assets/card-art/share/', root), { recursive: true });
  let total = 0;
  for (const animal of CHINESE_ZODIAC_ART) {
    const bytes = await shareJpeg(`public/assets/art/chinese-zodiac/${animal}-1920.webp`, { width: 1600, height: 900 });
    await writeFile(new URL(`public/assets/card-art/share/chinese-${animal}-1600.jpg`, root), bytes);
    total += bytes.length;
  }
  console.log(`Built the Chinese zodiac share art for ${CHINESE_ZODIAC_ART.length} animals (${Math.round(total / 1024)} KB)`);
}

export async function buildCardArt() {
  await mkdir(new URL('public/assets/card-art/panel/', root), { recursive: true });
  await mkdir(new URL('public/assets/card-art/share/', root), { recursive: true });
  let total = 0;
  for (const [key, path] of [...sources, ...lightSources]) {
    const input = new URL(path, root).pathname;
    for (const width of [400, 480]) {
      const bytes = await sharp(input).resize({ width }).avif({ quality: PANEL_QUALITY, effort: 6 }).toBuffer();
      await writeFile(new URL(`public/assets/card-art/panel/${key}-${width}.avif`, root), bytes);
      total += bytes.length;
    }
  }
  for (const [key, path, width] of SHARE_ART) {
    const share = await shareJpeg(path, { width });
    await writeFile(new URL(`public/assets/card-art/share/${key}-${width}.jpg`, root), share);
    total += share.length;
  }
  console.log(`Built card art for ${sources.length} pieces and their daylight twins (${Math.round(total / 1024)} KB)`);
  await buildChineseZodiacShareArt();
}

/** The pieces `--only` names, each one a piece the list holds. */
function onlyPieces(only, pieces) {
  for (const key of only ?? []) if (!pieces.includes(key)) throw new Error(`build-card-art: no piece named ${key}`);
  return only ?? pieces;
}

/** The share renderer's copies of the photographs and wheel pieces alone, so adding one rewrites no other file. */
export async function buildPhotoShareArt(only) {
  await mkdir(new URL('public/assets/card-art/share/', root), { recursive: true });
  const keys = onlyPieces(only, [...CARD_ART_PHOTOS, ...CARD_ART_WHEELS]);
  for (const [key, path, width] of SHARE_ART.filter(([name]) => name.startsWith('photo-') && keys.includes(name.slice('photo-'.length)))) {
    const share = await shareJpeg(path, { width });
    await writeFile(new URL(`public/assets/card-art/share/${key}-${width}.jpg`, root), share);
    console.log(`share/${key}-${width}.jpg, ${Math.round(share.length / 1024)} KB`);
  }
}

/** The 720px masters, from 1536x1024 sources named <key>-source.png or <key>-light-source.png. */
export async function buildCardArtMasters(dir) {
  const names = (await readdir(dir)).filter((name) => name.endsWith('-source.png'));
  for (const name of names) {
    const key = name.slice(0, -'-source.png'.length);
    const bytes = await sharp(join(dir, name)).resize({ width: 720, height: 480, fit: 'cover' }).webp({ quality: 80, effort: 6 }).toBuffer();
    await writeFile(new URL(`public/assets/card-art/${key}-720.webp`, root), bytes);
  }
  console.log(`Wrote ${names.length} card art masters`);
}

/** An original with rows of its own sky added above it (PHOTO_SKY). */
async function withSkyAbove(input, { rows, shift, feather }) {
  const { data, info: { width, height, channels } } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(width * (height + rows) * channels);
  data.copy(out, width * rows * channels);
  for (let y = 0; y < rows; y++) {
    const above = rows - y; // rows above the original's first row, 1 at the join
    const mirror = above <= feather ? 1 - (above - 1) / feather : 0;
    for (let x = 0; x < width; x++) {
      const from = x + shift < width ? x + shift : 2 * width - 1 - (x + shift);
      for (let c = 0; c < channels; c++) {
        out[(y * width + x) * channels + c] = Math.round(data[(y * width + from) * channels + c] * (1 - mirror) + data[((above - 1) * width + x) * channels + c] * mirror);
      }
    }
  }
  return sharp(out, { raw: { width, height: height + rows, channels } });
}

/** The photographs' 1200px masters, from generated originals and from the site's full-size originals. */
export async function buildCardArtPhotoMasters(dir, only) {
  await mkdir(new URL('public/assets/card-art/photo/', root), { recursive: true });
  for (const key of onlyPieces(only, CARD_ART_PHOTOS)) {
    let image;
    if (PHOTO_CUTS[key]) {
      const [name, from] = PHOTO_CUTS[key];
      const input = join(dir, `${name}.webp`);
      const { width, height } = await sharp(input).metadata();
      const left = Math.round(width * from), cutWidth = width - left, cutHeight = Math.round(cutWidth * 2 / 3);
      image = sharp(input).extract({ left, top: Math.round((height - cutHeight) / 2), width: cutWidth, height: cutHeight });
    } else if (PHOTO_SKY[key]) {
      image = await withSkyAbove(join(dir, `${key}-source.jpg`), PHOTO_SKY[key]);
    } else {
      image = sharp(join(dir, `${key}-source.png`));
    }
    // A card loads one of these over the network inside a chat, so each stays within PHOTO_BUDGET: the quality
    // steps down from 86 until it fits, and a piece that cannot fit by 70 fails the run.
    const sized = await image.resize({ width: 1200, height: 800, fit: 'cover' }).png().toBuffer();
    let bytes;
    for (let quality = 86; quality >= 70; quality -= 4) {
      bytes = await sharp(sized).webp({ quality, effort: 6 }).toBuffer();
      if (bytes.length <= PHOTO_BUDGET) break;
    }
    if (bytes.length > PHOTO_BUDGET) throw new Error(`build-card-art: ${key} does not fit ${PHOTO_BUDGET} bytes at quality 70`);
    await writeFile(new URL(`public/assets/card-art/photo/${key}-1200.webp`, root), bytes);
    console.log(`photo/${key}-1200.webp, ${Math.round(bytes.length / 1024)} KB`);
  }
}

/** Preserve the chosen 3:2 crop when rebuilding from the original portrait PNGs. */
export async function buildCardArtHiresMasters(dir) {
  for (const key of CARD_ART_HIRES_PIECES) {
    for (const theme of ['', '-light']) {
      const input = join(dir, `${key}${theme}-source.png`);
      const bytes = await sharp(input)
        .extract({ left: 0, top: HIRES_CROP_Y[key], width: 1536, height: 1024 })
        .resize(1200, 800)
        .webp({ quality: 90, effort: 6 })
        .toBuffer();
      await writeFile(new URL(`public/assets/card-art/${key}${theme}-1200.webp`, root), bytes);
    }
  }
  console.log(`Wrote high-resolution card art masters for ${CARD_ART_HIRES_PIECES.length} pieces and their daylight twins`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const at = process.argv.indexOf('--masters');
  const hiresAt = process.argv.indexOf('--hires-masters');
  const photoAt = process.argv.indexOf('--photo-masters');
  const onlyAt = process.argv.indexOf('--only');
  const only = onlyAt > 0 ? process.argv[onlyAt + 1].split(',') : undefined;
  if (photoAt > 0) await buildCardArtPhotoMasters(process.argv[photoAt + 1], only);
  else if (process.argv.includes('--photo-share')) await buildPhotoShareArt(only);
  else if (hiresAt > 0) await buildCardArtHiresMasters(process.argv[hiresAt + 1]);
  else if (at > 0) await buildCardArtMasters(process.argv[at + 1]);
  else if (process.argv.includes('--chinese-zodiac')) await buildChineseZodiacShareArt();
  else await buildCardArt();
}
