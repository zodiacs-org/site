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
 * left edge, the vertical centre and the width. `wide`, where a picture
 * needs it, changes how the wide layout sets it: `scale` is its height as a
 * share of the frame's (1.04 otherwise), `right` its distance from the
 * frame's right edge, `centerY` where its middle sits. scripts/build-hero-art.mjs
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
  'dusk-crescent': Object.freeze({
    alt: 'A thin crescent Moon and the evening star in a violet dusk sky.',
    band: Object.freeze({ left: 0.2, centerY: 0.4, width: 0.8 }),
  }),
  'people-instant-photos': Object.freeze({
    alt: 'Four instant photographs of people, each face hidden: behind a mirror ball, a bunch of flowers, a blur and a paper star.',
    band: Object.freeze({ left: 0.0, centerY: 0.5, width: 1.0 }),
    wide: Object.freeze({ scale: 0.86, right: '40px', centerY: '56%' }),
  }),
  'birthday-candles': Object.freeze({
    alt: 'Twelve lit candles in pastel colours, standing in a row on dark slate.',
    band: Object.freeze({ left: 0.0, centerY: 0.4, width: 1.0 }),
  }),
  'saturn-rings': Object.freeze({
    alt: 'Saturn and its rings seen close, the planet half in shadow.',
    band: Object.freeze({ left: 0.0, centerY: 0.5, width: 1.0 }),
  }),
  'moon-phases': Object.freeze({
    alt: 'The Moon\u2019s phases along an arc, from a thin crescent to full.',
    band: Object.freeze({ left: 0.0, centerY: 0.48, width: 1.0 }),
  }),
  'three-worlds': Object.freeze({
    alt: 'Three globes side by side: the Sun in violet light, the Moon, and the Earth with its blue edge.',
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'moon-crescent': Object.freeze({
    alt: 'The Moon half lit, its craters sharp along the line between light and shadow.',
    band: Object.freeze({ left: 0.2, centerY: 0.5, width: 0.8 }),
  }),
  'mercury-cratered': Object.freeze({
    alt: 'Mercury, grey and heavily cratered, lit from one side.',
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'full-moon': Object.freeze({
    alt: 'A full Moon, its seas and rayed craters in fine detail.',
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'jupiter-moon-shadow': Object.freeze({
    alt: 'Jupiter with its cloud bands and the small round shadow of one of its moons.',
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'star-nursery': Object.freeze({
    alt: 'A cloud of gas in soft pink and green with new stars scattered through it.',
    band: Object.freeze({ left: 0.22, centerY: 0.5, width: 0.75 }),
  }),
  'compatibility-wheels': Object.freeze({
    alt: 'Two of the site’s chart wheels, a small one set against a large one that runs off the edge.',
    band: Object.freeze({ left: 0.45, centerY: 0.62, width: 0.55 }),
  }),
  'group-charts-wheels': Object.freeze({
    alt: 'Five of the site’s chart wheels, overlapping.',
    band: Object.freeze({ left: 0.45, centerY: 0.45, width: 0.55 }),
  }),
  'chart-of-the-day-wheel': Object.freeze({
    alt: 'One of the site’s chart wheels, large, running off the edge.',
    band: Object.freeze({ left: 0.5, centerY: 0.5, width: 0.5 }),
    wide: Object.freeze({ right: '-90px' }),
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
