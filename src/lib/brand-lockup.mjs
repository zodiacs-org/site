/**
 * The brand lockup, owner-chosen 2026-10-19 for everything the site makes
 * (DESIGN.md, "Brand Lockup"): the tilted twelve-dot ring and ZODIACS · ORG.
 *
 * One source for every renderer: the Astro nav and footer, the static wing
 * pages and their footer, emails, the OG cards, the share and export images
 * (canvas and satori) and the assistant panels. Plain JavaScript, so the
 * plain-node generators import it as it is.
 *
 * The favicon and app icons keep the flat ring (BrandMark.astro,
 * public/assets/app-icons/), and on phones wing routes keep
 * ZODIACS | ASTROFOLIO in the top bar while consumer astrology routes show
 * ZODIACS alone (keeping Astrofolio in the menu, and in the footer on pages
 * that are not tools): the owner's
 * exceptions (updated 2027-01-01).
 */

/**
 * The ring seen tilted, as a carousel on an ellipse (rx 10, ry 4) in a
 * viewBox of -2 4 28 16. Dots nearer the viewer are larger and fully opaque,
 * the far ones small and faint, in deeper tones of the sign hues so the mark
 * reads on dark and light surfaces. Listed back to front, so nearer dots
 * paint over farther ones. The same numbers as the assistant cards' mark.
 */
export const TILTED_RING_VIEWBOX = '-2 4 28 16';
export const TILTED_RING_DOTS = Object.freeze([
  { cx: 12, cy: 8, r: 1.2, fill: '#D9694F', opacity: 0.45 },
  { cx: 17, cy: 8.54, r: 1.33, fill: '#5E9E70', opacity: 0.49 },
  { cx: 7, cy: 8.54, r: 1.33, fill: '#4CA88F', opacity: 0.49 },
  { cx: 3.34, cy: 10, r: 1.67, fill: '#7A57B0', opacity: 0.59 },
  { cx: 20.66, cy: 10, r: 1.67, fill: '#8463BC', opacity: 0.59 },
  { cx: 22, cy: 12, r: 2.15, fill: '#4A8FBD', opacity: 0.73 },
  { cx: 2, cy: 12, r: 2.15, fill: '#7FB24C', opacity: 0.73 },
  { cx: 20.66, cy: 14, r: 2.62, fill: '#CC6C84', opacity: 0.86 },
  { cx: 3.34, cy: 14, r: 2.62, fill: '#CF8B3A', opacity: 0.86 },
  { cx: 17, cy: 15.46, r: 2.97, fill: '#5FA352', opacity: 0.96 },
  { cx: 7, cy: 15.46, r: 2.97, fill: '#3FA0BD', opacity: 0.96 },
  { cx: 12, cy: 16, r: 3.1, fill: '#A764C0', opacity: 1 },
].map((dot) => Object.freeze(dot)));

/**
 * The ring carries the twelve signs in zodiac order, each in a deeper tone
 * of its pastel hue (the --sign-* tokens), with Libra at the front and
 * Aries, its opposite, at the back.
 */
export const TILTED_RING_SIGNS = Object.freeze([
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
]);
export const TILTED_RING_INKS = Object.freeze({
  aries: '#D9694F',
  taurus: '#5E9E70',
  gemini: '#8463BC',
  cancer: '#4A8FBD',
  leo: '#CC6C84',
  virgo: '#5FA352',
  libra: '#A764C0',
  scorpio: '#3FA0BD',
  sagittarius: '#CF8B3A',
  capricorn: '#7FB24C',
  aquarius: '#7A57B0',
  pisces: '#4CA88F',
});
export const TILTED_RING_FRONT = 'libra';

/** How many places after the front sign each dot sits, going round the ring. */
const RING_STEPS = TILTED_RING_DOTS.map((dot) => {
  const sign = TILTED_RING_SIGNS.findIndex((slug) => TILTED_RING_INKS[slug] === dot.fill);
  return (sign - TILTED_RING_SIGNS.indexOf(TILTED_RING_FRONT) + 12) % 12;
});

/**
 * The ring turned to bring `front` (a sign's slug) to the front, for an
 * image made for one person: their sign becomes the big dot nearest the
 * viewer, the others keep their zodiac order around it and the opposite
 * sign sits at the back. Only the inks move; the twelve places, sizes and
 * opacities stay. Without a sign the ring knows, it is the brand's own ring.
 *
 * @param {string | null | undefined} [front]
 * @returns {ReadonlyArray<Readonly<{ cx: number, cy: number, r: number, fill: string, opacity: number }>>}
 */
export function tiltedRingDots(front) {
  const turn = TILTED_RING_SIGNS.indexOf(front);
  if (turn < 0 || front === TILTED_RING_FRONT) return TILTED_RING_DOTS;
  return Object.freeze(TILTED_RING_DOTS.map((dot, index) => Object.freeze({
    ...dot,
    fill: TILTED_RING_INKS[TILTED_RING_SIGNS[(turn + RING_STEPS[index]) % 12]],
  })));
}

/**
 * The lockup's proportions, in ems of the type size: the words' tracking,
 * the space on either side of the dot (before tracking, so it sits centred),
 * the ring's width (its height is 4/7 of it) and the space between the ring
 * and the words.
 */
export const LOCKUP = Object.freeze({
  tracking: 0.2,
  dotSpace: 0.2,
  ringWidth: 2.625,
  gap: 0.75,
});

/** The type sizes: 13px in the nav, footers, cards and pages; 20px on 1200 x 630 images. */
export const LOCKUP_SIZE = Object.freeze({ page: 13, image: 20 });

/** The words as images draw them, and the name the live lockup is read by. */
export const LOCKUP_WORDS = Object.freeze({ name: 'ZODIACS', dot: '·', tld: 'ORG' });
export const LOCKUP_LABEL = 'Zodiacs.org';

/** The ring's height for a width: the viewBox is 7:4. */
export const tiltedRingHeight = (width) => Math.round((width * 4) / 7);

/** The ring's width for a type size. */
export const ringWidthFor = (size) => Math.round(size * LOCKUP.ringWidth);

/**
 * The twelve dots as SVG circles, turned to `front` when one is given (see tiltedRingDots).
 *
 * @param {string | null | undefined} [front]
 */
export const tiltedRingCircles = (front) => tiltedRingDots(front)
  .map((dot) => `<circle cx="${dot.cx}" cy="${dot.cy}" r="${dot.r}" fill="${dot.fill}" opacity="${dot.opacity}"/>`)
  .join('');

/**
 * The ring as inline SVG, `width` px wide; decorative, so hidden from assistive technology.
 *
 * @param {{ width?: number, className?: string, front?: string | null }} [options]
 */
export function tiltedRingSvg({ width = ringWidthFor(LOCKUP_SIZE.page), className = '', front = null } = {}) {
  const cls = className ? ` class="${className}"` : '';
  return `<svg${cls} viewBox="${TILTED_RING_VIEWBOX}" width="${width}" height="${tiltedRingHeight(width)}" fill="none" aria-hidden="true" focusable="false">${tiltedRingCircles(front)}</svg>`;
}

/**
 * The live words, written "Zodiacs·org" and capitalised by the stylesheet as
 * in the nav, hidden from assistive technology because the link carries the
 * name. `classes` names the three spans.
 */
export function lockupWordsHtml({ name, sep, tld }) {
  return `<span class="${name}" aria-hidden="true">Zodiacs<span class="${sep}">·</span><span class="${tld}">org</span></span>`;
}

/**
 * The words' declarations for a stylesheet, at `size` px: EB Garamond 400
 * capitals at 0.2em tracking, the dot muted with 0.2em either side, ORG at
 * 500 a step dimmer. `colors` are CSS values for the three parts.
 */
export function lockupWordsCss({ name, sep, tld, size = LOCKUP_SIZE.page, family = "'EB Garamond', Georgia, serif", colors }) {
  return [
    `.${name}{font:400 ${size}px/1 ${family};letter-spacing:${LOCKUP.tracking}em;text-transform:uppercase;color:${colors.name};white-space:nowrap}`,
    `.${sep}{margin:0 ${LOCKUP.dotSpace}em;color:${colors.sep}}`,
    `.${tld}{font-weight:500;color:${colors.tld}}`,
  ].join('\n');
}
