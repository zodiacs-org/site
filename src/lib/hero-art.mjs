/**
 * The photographs that sit behind a page's headline (HeroArt.astro): the
 * picture of that page's share card, so the page and its card show the same
 * thing. Owner-approved placements of 2026-11-29.
 *
 * Each picture ships in two cuts under public/assets/art/hero/, both from
 * the full-size original (2528 x 1696), never from the 1200px share-card
 * copy:
 *
 *   {name}-wide-{960,1440}.{avif,webp}  the whole 3:2 frame, for the wide
 *     layout, where the picture stands at the right behind the headline;
 *   {name}-band-{780,1170}.{avif,webp}  a 2:1 cut around the subject, for
 *     the short band above the headline on phones and tablets.
 *
 * `band` says where that cut is taken, as fractions of the original: the
 * left edge, the vertical centre and the width. scripts/build-hero-art.mjs
 * writes the files; src/lib/hero-art.test.ts checks they are all there.
 */

export const HERO_ART_WIDE_WIDTHS = Object.freeze([960, 1440]);
export const HERO_ART_BAND_WIDTHS = Object.freeze([780, 1170]);
export const HERO_ART_WIDE_RATIO = 2528 / 1696;
export const HERO_ART_BAND_RATIO = 2;

export const HERO_ART = Object.freeze({
  'solar-eclipse': Object.freeze({
    alt: 'A total solar eclipse: the black disc of the Moon with the Sun’s white corona streaming around it.',
    band: Object.freeze({ left: 0.2, centerY: 0.5, width: 0.8 }),
  }),
  'retrograde-loop': Object.freeze({
    alt: 'A planet’s path against the stars over several months, a string of bright points that doubles back in a loop.',
    band: Object.freeze({ left: 0.1, centerY: 0.47, width: 0.9 }),
  }),
  'sun-limb': Object.freeze({
    alt: 'The edge of the Sun in violet light, with a dark sunspot and a prominence lifting off the limb.',
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'moonrise-sea': Object.freeze({
    alt: 'A full Moon rising from a dark sea, its light laid across the water.',
    band: Object.freeze({ left: 0.2, centerY: 0.47, width: 0.8 }),
  }),
  'numerology-dial': Object.freeze({
    alt: 'A silver dial with engraved numbers and a single fine hand, seen close.',
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
});

/**
 * @param {string} name
 * @param {'wide' | 'band'} cut
 * @param {number} width
 * @param {'avif' | 'webp'} format
 */
export function heroArtSrc(name, cut, width, format) {
  return `/assets/art/hero/${name}-${cut}-${width}.${format}`;
}

/**
 * @param {string} name
 * @param {'wide' | 'band'} cut
 * @param {'avif' | 'webp'} format
 */
export function heroArtSrcset(name, cut, format) {
  const widths = cut === 'wide' ? HERO_ART_WIDE_WIDTHS : HERO_ART_BAND_WIDTHS;
  return widths.map((width) => `${heroArtSrc(name, cut, width, format)} ${width}w`).join(', ');
}

/** @param {'wide' | 'band'} cut @param {number} width */
export function heroArtHeight(cut, width) {
  return Math.round(width / (cut === 'wide' ? HERO_ART_WIDE_RATIO : HERO_ART_BAND_RATIO));
}
