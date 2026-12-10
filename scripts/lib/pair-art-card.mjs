/**
 * The picture on the 78 sign pair share cards (owner-chosen from mockups on
 * 2026-12-10): one clock face, unmirrored, with the two signs' discs lit on its
 * band and every other disc dimmed, the two lit ones lifted a little
 * (PAIR_ART.dim and PAIR_ART.lift), and the two signs' figures standing below
 * the band in the order its lit discs read, facing each other (the left one
 * mirrored), the same size, on one baseline.
 *
 * It is put together from the sign paintings' own pieces, which
 * `node scripts/build-sign-art.mjs --masters <dir> --cache <dir>` keeps in its
 * cache: `plate-<sign>.png`, the clock face painted with that sign on its
 * middle disc, and `cut-<sign>.png`, the sign's figure cut out. Neither is in
 * the repository. scripts/build-og-void.mjs takes that folder as
 * `--sign-art-cache <dir>` and lays the picture on the card where
 * PAIR_ART_CARD_ART (src/lib/og-art-cards.mjs) says.
 *
 * pairArtPlan() says, without any picture, which clock face a pair uses,
 * which discs are lit and which figure stands on the left;
 * pair-art-card.test.mjs checks it for all 78 pairs. composePairArt() draws
 * the picture. libvips output, like the paintings themselves.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { PAIR_ART_CARD_ART, PAIR_SLUGS, pairArtLeftToRight } from '../../src/lib/og-art-cards.mjs';
import { SIGN_ART_SIZE, SIGN_CARD_DIAL } from '../../src/lib/sign-card-glide.mjs';
import { OG_SIGNS } from '../../src/strings/seo.signs.mjs';

/** The twelve signs in zodiac order, as build-sign-art paints them along the band. */
const SIGNS = Object.freeze(OG_SIGNS.map((sign) => sign.slug));

/**
 * The geometry, in one place. Lengths are in pixels of the clock face as
 * build-sign-art paints it (SIGN_ART_SIZE, 4992 x 3328) unless they say
 * "picture" (the picture this module draws) or "card" (the 1200 x 630 card).
 */
export const PAIR_ART = Object.freeze({
  // The picture is the clock face drawn at 0.2981 of its size, 1488 x 992:
  // twice the 744 x 496 it takes on the card, so it stays sharp on a screen
  // that doubles the card.
  scale: 0.2981,
  pictureToCard: 2,
  // build-sign-art paints the clock face's ten discs, slots 0 to 9 from the
  // left, with the background's own sign on slot 4 (its MIDDLE) and the
  // zodiac running on from there to the right.
  middleSlot: 4,
  slots: 10,
  // The middle of each disc, slots 0 to 9. Measured on the twelve painted
  // clock faces in build-sign-art's cache: the faces differ only where the
  // discs are (each has its own sign on the middle disc), so each disc is one
  // region where they differ, and this is that region's centroid. Slots 0, 8
  // and 9 run off the clock face's edge, so theirs is the middle of the part
  // that shows. They lie on the band's circle (SIGN_CARD_DIAL.centre) but not
  // at even angles, because the band is photographed in perspective.
  // pair-art-card.test.mjs measures them again on the published paintings.
  discCentres: Object.freeze([
    [101, 1556], [570, 1260], [1154, 945], [1732, 690], [2305, 503],
    [2864, 357], [3414, 254], [3985, 180], [4553, 144], [4932, 109],
  ].map((centre) => Object.freeze(centre))),
  // A disc that is not one of the pair's is dimmed under a soft circle of
  // the void at 58% (70% until the owner's pick of 2026-12-10): its radius
  // is 250 px on slot 1, 9 px less on each slot to the right as the discs
  // grow smaller with distance, and 12% more than that, blurred by 14 px, so
  // the disc's rim is covered too.
  dim: Object.freeze({ slotOne: 250, perSlot: 9, reach: 1.12, colour: '#06070a', opacity: 0.58, blur: 14 }),
  // The pair's own discs are lifted a little (owner's pick, 2026-12-10):
  // before anything is laid on it, the clock face is brightened by
  // `brightness` (sharp's modulate) and shows through a white circle on each
  // lit disc, the disc's own radius (`reach` 1, so not the dimming's 1.12),
  // blurred by `blur` card pixels, in proportion to the circle's alpha. The
  // figures go on afterwards, so the lift never reaches them.
  lift: Object.freeze({ brightness: 1.25, reach: 1, blur: 2 }),
  // The band's inner rim, as a distance from the band's centre
  // (SIGN_CARD_DIAL.centre), measured on the clock face: inside it the face
  // is clear. A figure keeps 40 card pixels' worth of the clock face (80 px)
  // inside it.
  bandInner: 7850,
  bandMargin: 40,
  // The two figures: each is sized to the area of a 560 x 430 box of the
  // picture (280 x 215 on the card) and at most 600 picture pixels tall,
  // standing on one baseline 930 picture pixels down (465 on the card), with
  // at least 48 picture pixels (24 on the card) between them on every row,
  // the pair centred on card x 895 and kept between card x 572 and 1192.
  // When they do not fit clear of the band they are made 3% smaller at a
  // time.
  figures: Object.freeze({ area: 560 * 430, maxHeight: 600, baseline: 930, gap: 48, centre: 895, left: 572, right: 1192, shrink: 0.97, smallest: 0.4 }),
  // Each figure's two cast shadows are build-sign-art's, scaled to the
  // figure: 0.3 of the painting's at the figures' full area.
  shadowScale: 0.3,
  // The picture's own left and bottom edges fade into the void over 160 and
  // 200 picture pixels, so no edge of it shows on the card.
  edgeFade: Object.freeze({ left: 160, bottom: 200 }),
});

/** The picture's size, in its own pixels. */
export const PAIR_ART_PICTURE = Object.freeze({
  width: Math.round(SIGN_ART_SIZE.w * PAIR_ART.scale),
  height: Math.round(SIGN_ART_SIZE.h * PAIR_ART.scale),
});
if (PAIR_ART_PICTURE.width !== PAIR_ART_CARD_ART.width * PAIR_ART.pictureToCard || PAIR_ART_PICTURE.height !== PAIR_ART_CARD_ART.height * PAIR_ART.pictureToCard) {
  throw new Error(`pair-art-card: the ${PAIR_ART_PICTURE.width} x ${PAIR_ART_PICTURE.height} picture is not twice PAIR_ART_CARD_ART's ${PAIR_ART_CARD_ART.width} x ${PAIR_ART_CARD_ART.height}`);
}

/** A card x, in the picture's pixels. @param {number} cardX */
export const cardToPicture = (cardX) => (cardX - PAIR_ART_CARD_ART.left) * PAIR_ART.pictureToCard;

/** A disc's middle on the card, and its radius there. @param {number} slot */
export function discOnCard(slot) {
  const [x, y] = PAIR_ART.discCentres[slot];
  const k = PAIR_ART.scale / PAIR_ART.pictureToCard;
  return { x: PAIR_ART_CARD_ART.left + x * k, y: PAIR_ART_CARD_ART.top + y * k, r: discRadius(slot) * k };
}

/** A disc's radius on the clock face, as the dimming reckons it. @param {number} slot */
export function discRadius(slot) {
  return PAIR_ART.dim.slotOne - (slot - 1) * PAIR_ART.dim.perSlot;
}

/**
 * The discs the card shows whole enough to read: each disc's middle is on the
 * card, past the point where the picture has faded in by a disc's radius, and
 * inside the card's right edge by its radius, above the footer row.
 */
export const SHOWN_SLOTS = Object.freeze(Array.from({ length: PAIR_ART.slots }, (_, slot) => slot).filter((slot) => {
  const { x, y, r } = discOnCard(slot);
  return x - r >= PAIR_ART_CARD_ART.fade[1] && x + r <= 1200 && y > 0 && y + r < 630 - 150;
}));

/**
 * What a pair's picture shows. The clock face is the one whose middle sign
 * sits halfway between the two signs the shorter way round the zodiac, so the
 * two discs are as near the middle of the band as they can be, the earlier of
 * the two (going that way) on the left: Pisces and Aries take Pisces' clock
 * face, with Pisces on slot 4 and Aries on slot 5. A sign paired with itself
 * takes its own clock face, with its disc on slot 4. The figures stand in the
 * band's order (owner-approved 2026-12-10), each under its own disc's side:
 * the left one mirrored to face the right one. So on the Aries and Pisces
 * card the two fish stand on the left and the ram on the right, though the
 * page and the card's words name Aries first (pairArtLeftToRight in
 * src/lib/og-art-cards.mjs, which the alt text follows too).
 * @param {string} slug a pair page's slug, 'aries-leo'
 */
export function pairArtPlan(slug) {
  if (!PAIR_SLUGS.includes(slug)) throw new Error(`pairArtPlan: unknown pair ${slug}`);
  // the shorter way round the band, left to right in zodiac order
  const band = pairArtLeftToRight(slug);
  const left = SIGNS.indexOf(band[0]), span = (SIGNS.indexOf(band[1]) - left + 12) % 12;
  const middle = (left + Math.floor(span / 2)) % 12;
  const discs = Object.freeze(Array.from({ length: PAIR_ART.slots }, (_, slot) => SIGNS[(middle + slot - PAIR_ART.middleSlot + 12) % 12]));
  const lit = Object.freeze([...new Set(band)]);
  return Object.freeze({
    slug,
    plate: SIGNS[middle],
    discs,
    band,
    lit,
    litSlots: Object.freeze(lit.map((sign) => discs.indexOf(sign))),
    figures: band,
  });
}

/** The files composePairArt() reads from build-sign-art's cache. */
export const PAIR_ART_CACHE_FILES = Object.freeze(SIGNS.flatMap((sign) => [`plate-${sign}.png`, `cut-${sign}.png`]));

/**
 * Fails, naming what is missing, unless `dir` holds every piece the pair
 * pictures are made from, each clock face at build-sign-art's size.
 * @param {string} dir
 */
export async function checkSignArtCache(dir) {
  const missing = PAIR_ART_CACHE_FILES.filter((name) => !existsSync(join(dir, name)));
  if (missing.length) throw new Error(`--sign-art-cache ${dir}: missing ${missing.join(', ')} (node scripts/build-sign-art.mjs --masters <dir> --cache <dir> writes them)`);
  for (const sign of SIGNS) {
    const { width, height } = await sharp(join(dir, `plate-${sign}.png`)).metadata();
    if (width !== SIGN_ART_SIZE.w || height !== SIGN_ART_SIZE.h) throw new Error(`--sign-art-cache ${dir}: plate-${sign}.png is ${width} x ${height}, not ${SIGN_ART_SIZE.w} x ${SIGN_ART_SIZE.h}`);
  }
}

// ── Drawing ────────────────────────────────────────────────────────────────

/** A figure's cut-out trimmed to its outline, mirrored when it stands on the left. */
async function trimmed(dir, sign, flip) {
  const buf = await sharp(join(dir, `cut-${sign}.png`)).trim({ threshold: 1 }).png().toBuffer();
  return flip ? sharp(buf).flop().png().toBuffer() : buf;
}

/** Where each row of a figure, drawn at w x h, starts and ends. */
async function alphaRows(png, w, h) {
  const a = await sharp(png).resize(w, h).extractChannel(3).raw().toBuffer();
  const left = new Array(h).fill(Infinity), right = new Array(h).fill(-Infinity);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] > 90) { left[y] = Math.min(left[y], x); right[y] = Math.max(right[y], x); }
  return { left, right };
}

/** A soft black shadow of a figure, as a layer with its offset (build-sign-art's shadowOf). */
async function shadow(png, sigma, dx, dy, opacity) {
  const pad = Math.ceil(sigma * 3);
  const a = await sharp(png).extractChannel(3).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0 } }).blur(Math.max(0.3, sigma)).linear(opacity, 0).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  const { width, height } = a.info, rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) rgba[i * 4 + 3] = a.data[i];
  return { input: await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer(), dx: dx - pad, dy: dy - pad };
}

/** The figure over its two cast shadows (build-sign-art's, scaled by k), as layers with the figure's corner at (x, y). */
async function figureLayers(png, x, y, k) {
  const far = await shadow(png, 46 * k, 34 * k, 52 * k, 0.62), near = await shadow(png, 12 * k, 10 * k, 16 * k, 0.7);
  return [
    { input: far.input, left: Math.round(x + far.dx), top: Math.round(y + far.dy) },
    { input: near.input, left: Math.round(x + near.dx), top: Math.round(y + near.dy) },
    { input: png, left: Math.round(x), top: Math.round(y) },
  ];
}

/** Layers cut to the picture where they run past it (sharp refuses them otherwise). */
async function fit(layers, W, H) {
  const out = [];
  for (const l of layers) {
    const m = await sharp(l.input).metadata();
    const x0 = Math.max(0, l.left), y0 = Math.max(0, l.top), x1 = Math.min(W, l.left + m.width), y1 = Math.min(H, l.top + m.height);
    if (x1 <= x0 || y1 <= y0) continue;
    out.push({ input: await sharp(l.input).extract({ left: x0 - l.left, top: y0 - l.top, width: x1 - x0, height: y1 - y0 }).png().toBuffer(), left: x0, top: y0 });
  }
  return out;
}

/**
 * The two figures facing each other, `a` on the left and mirrored, sized to
 * the same area, standing on one baseline, set as close as `gap` allows row by row,
 * inside [xMin, xMax] and clear of whatever `blocked(x, y)` says (all in the
 * picture's pixels). Smaller by `shrink` at a time until they fit.
 */
async function facingPair(dir, a, b, { area, gap, baseline, xMin, xMax, centre, blocked, maxH, shrink, smallest }) {
  const figs = [];
  for (const [sign, flip] of [[a, true], [b, false]]) {
    const png = await trimmed(dir, sign, flip);
    const m = await sharp(png).metadata();
    figs.push({ sign, png, ar: m.width / m.height });
  }
  for (let scale = 1; scale > smallest; scale *= shrink) {
    const sized = [];
    for (const f of figs) {
      let w = Math.sqrt(area * f.ar) * scale, h = w / f.ar;
      if (h > maxH * scale) { h = maxH * scale; w = h * f.ar; }
      sized.push({ ...f, w: Math.round(w), h: Math.round(h) });
    }
    // each figure's rows, on the shared baseline
    const rows = Math.max(...sized.map((f) => f.h));
    const prof = [];
    for (const f of sized) prof.push(await alphaRows(f.png, f.w, f.h));
    // the first at x = 0: the smallest offset for the second that keeps the gap on every row
    let need = -Infinity;
    for (let r = 0; r < rows; r++) {
      const ya = r - (rows - sized[0].h), yb = r - (rows - sized[1].h);
      if (ya < 0 || yb < 0) continue;
      const ra = prof[0].right[ya], lb = prof[1].left[yb];
      if (ra === -Infinity || lb === Infinity) continue;
      need = Math.max(need, ra + gap - lb);
    }
    if (need === -Infinity) need = sized[0].w + gap;
    const total = need + sized[1].w;
    let ax = centre - total / 2;
    ax = Math.max(xMin, Math.min(ax, xMax - total));
    const place = [{ ...sized[0], x: ax, y: baseline - sized[0].h }, { ...sized[1], x: ax + need, y: baseline - sized[1].h }];
    if (place[0].x < xMin - 1 || place[1].x + place[1].w > xMax + 1) continue;
    let clear = true;
    for (const [i, f] of place.entries()) {
      const p = prof[i];
      for (let y = 0; y < f.h && clear; y += 3) {
        if (p.left[y] === Infinity) continue;
        for (let x = p.left[y]; x <= p.right[y]; x += 6) if (blocked(f.x + x, f.y + y)) { clear = false; break; }
      }
    }
    if (!clear) continue;
    const out = [];
    for (const f of place) out.push({ ...f, png: await sharp(f.png).resize(f.w, f.h, { kernel: 'lanczos3' }).png().toBuffer() });
    return { place: out, scale };
  }
  throw new Error(`pair-art-card: no room for ${a} and ${b} under the band`);
}

/**
 * The clock face (`plate`, already at the picture's size) with the pair's lit
 * discs lifted by PAIR_ART.lift: the face brightened, shown through a soft
 * white circle on each lit disc, weighted by the circle's alpha.
 * @param {Buffer} plate
 * @param {ReturnType<typeof pairArtPlan>} plan
 * @param {number} W
 * @param {number} H
 */
async function liftLitDiscs(plate, plan, W, H) {
  const { lift } = PAIR_ART, k = PAIR_ART.scale;
  const circles = plan.litSlots.map((slot) => {
    const [x, y] = PAIR_ART.discCentres[slot];
    return `<circle cx="${(x * k).toFixed(1)}" cy="${(y * k).toFixed(1)}" r="${(discRadius(slot) * lift.reach * k).toFixed(1)}" fill="#fff"/>`;
  });
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="s"><feGaussianBlur stdDeviation="${(lift.blur * PAIR_ART.pictureToCard).toFixed(1)}"/></filter></defs><g filter="url(#s)">${circles.join('')}</g></svg>`);
  const brighter = await sharp(await sharp(plate).modulate({ brightness: lift.brightness }).ensureAlpha().png().toBuffer())
    .composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  return sharp(plate).composite([{ input: brighter, left: 0, top: 0 }]).png().toBuffer();
}

/**
 * A pair's picture, PAIR_ART_PICTURE in size, as a PNG, from the pieces in
 * `dir` (build-sign-art's cache; checkSignArtCache checks it first).
 * @param {string} slug
 * @param {string} dir
 * @returns {Promise<{ png: Buffer, plan: ReturnType<typeof pairArtPlan>, scale: number }>}
 */
export async function composePairArt(slug, dir) {
  const plan = pairArtPlan(slug);
  const k = PAIR_ART.scale, { width: W, height: H } = PAIR_ART_PICTURE;
  const plate = await sharp(join(dir, `plate-${plan.plate}.png`)).resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();
  const base = await liftLitDiscs(plate, plan, W, H);
  // every disc but the pair's, dimmed
  const { dim } = PAIR_ART;
  const dims = [];
  for (let slot = 0; slot < PAIR_ART.slots; slot++) {
    if (plan.lit.includes(plan.discs[slot])) continue;
    const [x, y] = PAIR_ART.discCentres[slot], r = discRadius(slot) * dim.reach * k;
    dims.push(`<circle cx="${(x * k).toFixed(1)}" cy="${(y * k).toFixed(1)}" r="${r.toFixed(1)}" fill="${dim.colour}" fill-opacity="${dim.opacity}"/>`);
  }
  const dimSvg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="s"><feGaussianBlur stdDeviation="${(dim.blur * k).toFixed(1)}"/></filter></defs><g filter="url(#s)">${dims.join('')}</g></svg>`);
  // the band, in the picture's pixels: a figure stays inside its inner rim, less the margin
  const [cx, cy] = SIGN_CARD_DIAL.centre;
  const clearance = PAIR_ART.bandMargin * k * PAIR_ART.pictureToCard;
  const blocked = (x, y) => Math.hypot(x / k - cx, y / k - cy) > PAIR_ART.bandInner - clearance / k;
  const fig = PAIR_ART.figures;
  const { place, scale } = await facingPair(dir, plan.figures[0], plan.figures[1], {
    area: fig.area, gap: fig.gap, baseline: fig.baseline, maxH: fig.maxHeight, shrink: fig.shrink, smallest: fig.smallest,
    xMin: cardToPicture(fig.left), xMax: cardToPicture(fig.right), centre: cardToPicture(fig.centre), blocked,
  });
  const layers = [{ input: dimSvg, left: 0, top: 0 }];
  for (const f of place) layers.push(...await figureLayers(f.png, f.x, f.y, PAIR_ART.shadowScale * Math.sqrt((f.w * f.h) / fig.area)));
  // the picture's own left and bottom edges fade into the void, so no edge shows on the card
  const edges = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
    <linearGradient id="l" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${dim.colour}" stop-opacity="1"/><stop offset="${(PAIR_ART.edgeFade.left / W).toFixed(3)}" stop-color="${dim.colour}" stop-opacity="0"/></linearGradient>
    <linearGradient id="b" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="${dim.colour}" stop-opacity="1"/><stop offset="${(PAIR_ART.edgeFade.bottom / H).toFixed(3)}" stop-color="${dim.colour}" stop-opacity="0"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#l)"/><rect width="100%" height="100%" fill="url(#b)"/></svg>`);
  layers.push({ input: edges, left: 0, top: 0 });
  const png = await sharp(base).composite(await fit(layers, W, H)).png({ compressionLevel: 3 }).toBuffer();
  return { png, plan, scale };
}
